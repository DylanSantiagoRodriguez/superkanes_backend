const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const sharp = require('sharp');
const { PDFDocument } = require('pdf-lib');
const { unzipSync, strFromU8 } = require('fflate');

module.exports = async function signatures({base, request, owner, org, otherOrg, ids, adminToken, staffToken, app}) {
  const root = `${base}/api/v1/signatures`, headers = { Authorization:`Bearer ${adminToken}`, 'X-Organization-Id':org };
  const image = await sharp(Buffer.from('<svg width="600" height="200"><rect width="600" height="200" fill="white"/><path d="M30 150 Q100 10 160 130 T350 80 L500 130" stroke="black" stroke-width="4" fill="none"/></svg>')).png().toBuffer();
  async function call(path, method='GET', body, status=200, extra={}) {
    const response = await fetch(root+path, {method,headers:{...headers,'Content-Type':'application/json',...extra},...(body === undefined ? {} : {body:JSON.stringify(body)})});
    const data = await response.json(); assert.equal(response.status,status,`${method} ${path}: ${JSON.stringify(data)}`); return data;
  }
  async function create(kind,row,tutor=ids.tutor,key=randomUUID(),status=201,extra={}) {
    return call(`/targets/${kind}/${row.id}`,'POST',{tutor_id:tutor},status,{'Idempotency-Key':key,'If-Match':`"${row.version}"`,...extra});
  }
  async function submit(s,key=randomUUID(),bytes=image,status=201) {
    const form = new FormData(); form.append('file',new Blob([bytes],{type:'image/png'}),'firma.png');
    const response = await fetch(root+'/public/submit',{method:'POST',headers:{'X-Signature-Token':s.token,'Idempotency-Key':key},body:form});
    const data=await response.json();assert.equal(response.status,status,JSON.stringify(data));return data;
  }
  const view = (s,status=200) => call('/public/view','GET',undefined,status,{Authorization:'','X-Signature-Token':s.token});
  const attention=(await request('POST','/atencion_clinica/con-historia',{mascota_id:ids.mascota,sede_id:ids.sede,fecha_atencion:new Date().toISOString(),profesional_id:ids.profesional,motivo_consulta:'Historia sintética para firmas'},201)).data;
  let revision=(await owner.query('SELECT * FROM vet.revision_clinica WHERE atencion_id=$1',[attention.id]))[0];
  const draftSession=await create('historia',revision);
  await view(draftSession);
  await submit(draftSession);
  assert.equal((await call(`/targets/historia/${revision.id}`)).data.find(s=>s.id===draftSession.id).vigente,true);
  await create('historia',revision,ids.tutor,randomUUID(),409);
  revision=(await request('PATCH',`/revision_clinica/${revision.id}`,{motivo_consulta:'Borrador modificado después de firma'},200,{'If-Match':`"${revision.version}"`})).data;
  assert.equal((await call(`/targets/historia/${revision.id}`)).data.find(s=>s.id===draftSession.id).vigente,false);
  const draftChanged=await create('historia',revision);
  revision=(await request('PATCH',`/revision_clinica/${revision.id}`,{motivo_consulta:'Historia sintética para firmas'},200,{'If-Match':`"${revision.version}"`})).data;
  await view(draftChanged,412);
  await submit(draftChanged,randomUUID(),image,412);
  const secondDraft=await create('historia',revision); await submit(secondDraft);
  assert.equal((await call(`/targets/historia/${revision.id}`)).data.filter(s=>s.estado==='firmada' && s.vigente).length,1);
  const oldWord=await fetch(root+`/sessions/${draftSession.id}/word`,{headers}); assert.equal(oldWord.status,200);
  assert.match(strFromU8(unzipSync(Buffer.from(await oldWord.arrayBuffer()))['word/document.xml']),/Historia sintética para firmas/);

  const pdf=await PDFDocument.create();pdf.addPage().drawText('Consentimiento sintetico. Autorizacion limitada al procedimiento descrito.');
  const fileForm=new FormData();fileForm.append('file',new Blob([await pdf.save()],{type:'application/pdf'}),'consentimiento.pdf');
  const upload=await fetch(`${base}/api/v1/storage/clinical/revisiones/${revision.id}/adjuntos`,{method:'POST',headers:{...headers,'Idempotency-Key':randomUUID(),'If-Match':`"${revision.version}"`},body:fileForm});
  const uploaded=await upload.json();assert.equal(upload.status,201,JSON.stringify(uploaded));revision=uploaded.data.revision;
  const consentBody={atencion_id:attention.id,procedimiento:'Procedimiento sintético',alcance:'Solo prueba',plantilla_id:ids.plantilla_consentimiento,documento_archivo_id:uploaded.data.archivo.id,hash_documento:uploaded.data.archivo.sha256};
  const consent=(await request('POST','/consentimiento',consentBody,201)).data;
  const closed=(await request('POST',`/clinica/revisiones/${revision.id}/guardar`,{revision:{evaluacion:'Evaluación DEMO',plan:'Plan DEMO'},close:true},201,{'If-Match':`"${revision.version}"`})).data.revision;
  await create('historia',closed,ids.tutor,randomUUID(),401,{Authorization:''});
  await create('historia',closed,ids.tutor,randomUUID(),403,{Authorization:`Bearer ${staffToken}`});
  await create('historia',closed,ids.tutor,randomUUID(),404,{'X-Organization-Id':otherOrg});
  await create('historia',closed,ids.otherTutor,randomUUID(),409);
  await create('historia',closed,ids.tutor,randomUUID(),412,{'If-Match':'"999"'});
  const first=await create('historia',closed), renewed=await create('historia',closed);
  await view(first,410); await view(renewed);
  await call(`/sessions/${renewed.id}/cancel`,'POST',undefined,200,{'If-Match':`"${renewed.version}"`});
  await view(renewed,410); await submit(renewed,randomUUID(),image,410);
  const key=randomUUID(), session=await create('historia',closed,ids.tutor,key);
  assert.equal((await create('historia',closed,ids.tutor,key)).token,session.token);
  await create('historia',closed,ids.otherTutor,key,409);
  const v=await view(session);assert.equal(v.tutor,'Ana Prueba');assert.match(v.lines.join(' '),/Historia sintética/);assert.equal(v.token,undefined);
  await call('/public/view','GET',undefined,410,{Authorization:'','X-Signature-Token':'x'.repeat(43)});
  const blank=await sharp({create:{width:600,height:200,channels:3,background:'white'}}).png().toBuffer();
  await submit(session,randomUUID(),blank,400);
  await owner.query('UPDATE vet.mascota_tutor SET autorizado_consentir=false WHERE id=$1',[ids.principal]);
  await view(session,409);
  await owner.query('UPDATE vet.mascota_tutor SET autorizado_consentir=true WHERE id=$1',[ids.principal]);
  // Request origin/session revocation is revalidated without relying on an access token on the phone.
  const [stored]=await owner.query('SELECT * FROM vet.solicitud_firma WHERE id=$1',[session.id]);
  await owner.query('UPDATE auth.session SET revoked_at=now() WHERE id=$1',[stored.sesion_id]);
  await view(session,410);
  await owner.query('UPDATE auth.session SET revoked_at=NULL WHERE id=$1',[stored.sesion_id]);
  await owner.query('UPDATE auth.credential SET platform_admin=false WHERE usuario_id=$1',[stored.creado_por]);await view(session,403);await owner.query('UPDATE auth.credential SET platform_admin=true WHERE usuario_id=$1',[stored.creado_por]);
  const submitKey=randomUUID();
  const concurrent=await Promise.all([submit(session,submitKey),submit(session,submitKey)]);
  assert.equal(concurrent[0].estado,'firmada');assert.equal(concurrent[1].id,session.id);
  await submit(session,randomUUID(),image,409);
  assert.equal((await view(session)).lines,undefined);
  const reread=(await request('GET',`/revision_clinica/${closed.id}`)).data;assert.deepEqual(reread,closed);
  const list=await call(`/targets/historia/${closed.id}`);assert.equal(list.data.filter(s=>s.estado==='firmada' && s.vigente).length,1);
  const wordResponse=await fetch(root+`/sessions/${session.id}/word`,{headers});assert.equal(wordResponse.status,200);
  const word=Buffer.from(await wordResponse.arrayBuffer()), zip=unzipSync(word), xml=strFromU8(zip['word/document.xml']);
  assert.match(xml,/<w:drawing>/);assert.match(xml,/Evaluación DEMO/);assert.ok(Object.keys(zip).some(k=>k.startsWith('word/media/')&&k.endsWith('.png')));
  const photo=await fetch(root+`/sessions/${session.id}/image`,{headers});assert.equal(photo.status,200);assert.equal(photo.headers.get('cache-control'),'private, no-store');
  assert.equal((await fetch(root+`/sessions/${session.id}/word`,{headers:{...headers,'X-Organization-Id':otherOrg}})).status,404);
  assert.equal((await fetch(root+`/sessions/${session.id}/word`)).status,401);
  await assert.rejects(owner.query("UPDATE vet.solicitud_firma SET estado='cancelada' WHERE id=$1",[session.id]),/inmutable/);
  // Verify RLS with the real application connection and an unrelated tenant.
  const {DataSource}=require('typeorm'); const source=app.get(DataSource);
  await source.transaction(async m=>{await m.query("SELECT set_config('app.organizacion_id',$1,true)",[otherOrg]);assert.equal((await m.query('SELECT id FROM vet.solicitud_firma WHERE id=$1',[session.id])).length,0);const [rows]=await m.query("UPDATE vet.solicitud_firma SET estado='cancelada' WHERE id=$1 RETURNING id",[session.id]);assert.deepEqual(rows,[]);});
  // Read and write permissions inherited from the target site are enforced on signed evidence too.
  const reader=randomUUID(),member=randomUUID(),role=randomUUID(),sharedRole=randomUUID(),site=randomUUID(),readerSession=randomUUID();
  await owner.query("INSERT INTO vet.usuario(id,proveedor_identidad,identificador_externo,nombre,email) VALUES($1::uuid,'local',$1::uuid::text,'Lector firmas sintetico','firma-reader@example.test')",[reader]);
  await owner.query('INSERT INTO auth.credential(usuario_id,password_hash) SELECT $1,password_hash FROM auth.credential WHERE usuario_id=$2',[reader,stored.creado_por]);
  await owner.query("INSERT INTO auth.session(id,usuario_id,credential_version,expires_at) VALUES($1,$2,1,now()+interval '1 hour')",[readerSession,reader]);
  await owner.query('INSERT INTO vet.membresia(id,organizacion_id,usuario_id) VALUES($1,$2,$3)',[member,org,reader]);
  await owner.query("INSERT INTO vet.sede(id,organizacion_id,nombre,codigo) VALUES($1,$2,'Firma otra sede','F21')",[site,org]);
  await owner.query("INSERT INTO vet.rol(id,organizacion_id,nombre) VALUES($1,$3,'Firmas sitio'),($2,$3,'Firmas compartidos')",[role,sharedRole,org]);
  await owner.query("INSERT INTO vet.rol_permiso(organizacion_id,rol_id,permiso_id) SELECT $1,$2,id FROM vet.permiso WHERE codigo=ANY($3::text[])",[org,role,['revision_clinica.read','revision_clinica.update','atencion_clinica.read','sede.read']]);
  await owner.query("INSERT INTO vet.rol_permiso(organizacion_id,rol_id,permiso_id) SELECT $1,$2,id FROM vet.permiso WHERE codigo=ANY($3::text[])",[org,sharedRole,['mascota.read','archivo.read','archivo.create']]);
  await owner.query('INSERT INTO vet.asignacion_rol(organizacion_id,membresia_id,rol_id,sede_id) VALUES($1,$2,$3,$4),($1,$2,$5,NULL)',[org,member,role,site,sharedRole]);
  const {TokenService}=require('../dist/auth/token.service'),readerToken=await app.get(TokenService).issue(reader,readerSession);
  await create('historia',closed,ids.tutor,randomUUID(),404,{Authorization:`Bearer ${readerToken}`});
  assert.equal((await fetch(root+`/sessions/${session.id}/word`,{headers:{...headers,Authorization:`Bearer ${readerToken}`}})).status,404);
  await owner.query('UPDATE vet.asignacion_rol SET sede_id=$1 WHERE rol_id=$2',[ids.sede,role]);
  assert.equal((await fetch(root+`/sessions/${session.id}/word`,{headers:{...headers,Authorization:`Bearer ${readerToken}`}})).status,200);
  await owner.query('UPDATE vet.membresia SET activo=false WHERE id=$1',[member]);
  assert.equal((await fetch(root+`/sessions/${session.id}/word`,{headers:{...headers,Authorization:`Bearer ${readerToken}`}})).status,403);
  const cs=await create('consentimiento',consent);assert.equal((await view(cs)).hasOriginal,true);
  const original=await fetch(root+'/public/document',{headers:{'X-Signature-Token':cs.token}});assert.equal(original.status,200);assert.equal(original.headers.get('content-type'),'application/pdf');
  const {StorageService}=require('../dist/storage/storage.service'),storage=app.get(StorageService),save=storage.storeClinical;storage.storeClinical=async()=>{throw new (require('@nestjs/common').ServiceUnavailableException)('Synthetic storage failure')};try{await submit(cs,randomUUID(),image,503)}finally{storage.storeClinical=save}assert.equal((await view(cs)).estado,'pendiente');assert.equal((await owner.query('SELECT id FROM vet.firma_consentimiento WHERE consentimiento_id=$1',[consent.id])).length,0);
  await submit(cs);assert.equal((await request('GET',`/consentimiento/${consent.id}`)).data.estado,'aceptado');
  const [evidence]=await owner.query('SELECT * FROM vet.firma_consentimiento WHERE consentimiento_id=$1',[consent.id]);assert.equal(evidence.metodo,'presencial_digital');assert.equal(evidence.hash_documento_aceptado,consent.hash_documento);assert.equal(evidence.identidad_firmante_snapshot.nombres,'Ana');
  const changed=(await request('POST','/consentimiento',consentBody,201)).data, changedSession=await create('consentimiento',changed);
  await request('PATCH',`/consentimiento/${changed.id}`,{estado:'pendiente'},200,{'If-Match':`"${changed.version}"`});await view(changedSession,412);await submit(changedSession,randomUUID(),image,412);
  // Expiration tested via a synthetic session inserted by the fixture owner; immutable rows are never edited.
  const expiredId=randomUUID(),{SignaturesService}=require('../dist/signatures/signatures.service');const service=app.get(SignaturesService);const token=service.token(expiredId);const {createHash}=require('node:crypto');
  await owner.query(`INSERT INTO vet.solicitud_firma(id,organizacion_id,creado_por,sesion_id,clave,request_hash,token_hash,revision_id,tutor_id,version_documento,documento_snapshot,identidad_snapshot,hash_documento,vence_en) SELECT $1,organizacion_id,creado_por,sesion_id,$2,request_hash,$3,revision_id,tutor_id,version_documento,documento_snapshot,identidad_snapshot,hash_documento,now()-interval '1 minute' FROM vet.solicitud_firma WHERE id=$4`,[expiredId,randomUUID(),createHash('sha256').update(token).digest('hex'),session.id]);await view({token},410);await submit({token},randomUUID(),image,410);
  if(process.env.TEST_SIGNATURE_BROWSER==='true') await require('../../superkanes_frontend/test/signatures-browser.cjs')({base,adminToken,org,request,consentBody,closed,session});
  console.log('OK: firmas QR, PNG real, Word con imagen, aceptación, RLS, permisos, tutor, cierre inmutable, sesión revocada, cancelación, expiración, versión y envíos concurrentes idempotentes.');
};
