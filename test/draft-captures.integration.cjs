const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const sharp=require('sharp');
module.exports=async function({base,request,owner,org,otherOrg,ids,adminToken,staffToken,app}){
 const headers={Authorization:`Bearer ${adminToken}`,'X-Organization-Id':org};
 const root=base+'/api/v1/signatures';
 async function call(path,method='GET',body,status=200,extra={}){const r=await fetch(root+path,{method,headers:{...headers,'Content-Type':'application/json',...extra},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data;}
 const input={mascota_id:ids.mascota,sede_id:ids.sede,tutor_id:ids.tutor,draft:{motivo_consulta:'Captura sin registro DEMO',documento:{type:'doc',content:[{type:'paragraph',content:[{type:'text',text:'Documento aún sin guardar'}]}]}}};
 const count=async()=>await owner.query('SELECT (SELECT count(*) FROM vet.atencion_clinica) AS atenciones,(SELECT count(*) FROM vet.revision_clinica) AS revisiones,(SELECT count(*) FROM vet.archivo) AS archivos');
 const before=await count();
 const options=await call('/captures/options','POST',{mascota_id:ids.mascota,sede_id:ids.sede},201);assert.ok(options.tutors.some(t=>t.id===ids.tutor));
 await call('/captures','POST',input,403,{'Idempotency-Key':randomUUID(),Authorization:`Bearer ${staffToken}`});
 const key=randomUUID(),capture=await call('/captures','POST',input,201,{'Idempotency-Key':key});
 assert.equal((await call('/captures','POST',input,201,{'Idempotency-Key':key})).token,capture.token);
 await call('/captures','POST',{...input,draft:{...input.draft,motivo_consulta:'Cambio'}},409,{'Idempotency-Key':key});
 await call('/captures/'+capture.id,'GET',undefined,404,{'X-Organization-Id':otherOrg});
 await call('/public/capture-view','GET',undefined,200,{'X-Signature-Token':capture.token,Authorization:''});
 const image=await sharp(Buffer.from('<svg width="600" height="200"><rect width="600" height="200" fill="white"/><path d="M30 150 Q100 10 160 130 T350 80 L500 130" stroke="black" stroke-width="4" fill="none"/></svg>')).png().toBuffer();
 async function upload(c,k,bytes=image,status=201){const f=new FormData();f.append('file',new Blob([bytes],{type:'image/png'}),'firma.png');const r=await fetch(root+'/public/capture-submit',{method:'POST',headers:{'X-Signature-Token':c.token,'Idempotency-Key':k},body:f});const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return data;}
 const blank=await sharp({create:{width:600,height:200,channels:3,background:'white'}}).png().toBuffer();await upload(capture,randomUUID(),blank,400);
 const uploadKey=randomUUID();const concurrent=await Promise.all([upload(capture,uploadKey),upload(capture,uploadKey)]);assert.equal(concurrent[0].estado,'firmada');
 await upload(capture,randomUUID(),image,409);
 assert.deepEqual(await count(),before,'La captura NO debe crear atención/revisión/archivo');
 const {DraftCapturesService}=require('../dist/signatures/draft-captures.service');const service=app.get(DraftCapturesService),stored=service.captures.get(capture.id);
 await owner.query('UPDATE auth.session SET revoked_at=now() WHERE id=$1',[stored.identity.sessionId]);await call('/public/capture-view','GET',undefined,410,{'X-Signature-Token':capture.token,Authorization:''});await owner.query('UPDATE auth.session SET revoked_at=NULL WHERE id=$1',[stored.identity.sessionId]);
 await owner.query('UPDATE vet.mascota_tutor SET autorizado_consentir=false WHERE id=$1',[ids.principal]);await call('/public/capture-view','GET',undefined,409,{'X-Signature-Token':capture.token,Authorization:''});await owner.query('UPDATE vet.mascota_tutor SET autorizado_consentir=true WHERE id=$1',[ids.principal]);
 const attention=(await request('POST','/atencion_clinica/con-historia',{mascota_id:ids.mascota,sede_id:ids.sede,profesional_id:ids.profesional,fecha_atencion:new Date().toISOString(),...input.draft},201)).data;
 let [revision]=await owner.query('SELECT * FROM vet.revision_clinica WHERE atencion_id=$1',[attention.id]);
 const attach=()=>call(`/captures/${capture.id}/attach`,'POST',{revision_id:revision.id},201,{'If-Match':`"${revision.version}"`});
 const attached=await Promise.all([attach(),attach()]);assert.equal(attached[0].id,attached[1].id);assert.equal(attached[0].estado,'firmada');
 assert.equal((await attach()).id,attached[0].id);
 const word=await fetch(root+`/sessions/${attached[0].id}/word`,{headers});assert.equal(word.status,200);
 const {unzipSync,strFromU8}=require('fflate');const xml=strFromU8(unzipSync(Buffer.from(await word.arrayBuffer()))['word/document.xml']);assert.match(xml,/Documento aún sin guardar/);assert.match(xml,/<w:drawing>/);
 assert.equal((await owner.query('SELECT count(*) AS n FROM vet.solicitud_firma WHERE revision_id=$1 AND estado=\'firmada\'',[revision.id]))[0].n,'1');
 const changed=await call('/captures','POST',{revision_id:revision.id,tutor_id:ids.tutor,draft:input.draft},201,{'Idempotency-Key':randomUUID()});await upload(changed,randomUUID());
 revision=(await request('PATCH',`/revision_clinica/${revision.id}`,{motivo_consulta:'Contenido cambiado'},200,{'If-Match':`"${revision.version}"`})).data;
 await call(`/captures/${changed.id}/attach`,'POST',{revision_id:revision.id},409,{'If-Match':`"${revision.version}"`});
 await call(`/captures/${changed.id}/attach`,'POST',{revision_id:ids.revision_clinica},409,{'If-Match':'"1"'});
 const cancelled=await call('/captures','POST',input,201,{'Idempotency-Key':randomUUID()});await call(`/captures/${cancelled.id}/cancel`,'POST',{},201);await call('/public/capture-view','GET',undefined,410,{'X-Signature-Token':cancelled.token,Authorization:''});
 const expired=await call('/captures','POST',input,201,{'Idempotency-Key':randomUUID()});service.captures.get(expired.id).expires=Date.now()-1;await upload(expired,randomUUID(),image,410);
 if(process.env.TEST_CAPTURE_BROWSER==='true'){
  const mobile=await call('/captures','POST',input,201,{'Idempotency-Key':randomUUID()});const prior=await count();
  await require('../../superkanes_frontend/test/capture-mobile-browser.cjs')({base,token:mobile.token});
  assert.equal((await call('/captures/'+mobile.id)).estado,'firmada');assert.deepEqual(await count(),prior);
 }
 console.log('OK: captura previa sin registros/archivos; TTL, sesión, tutor, aislamiento, reintentos/concurrencia, snapshot exacto, asociación única y Word.');
};
