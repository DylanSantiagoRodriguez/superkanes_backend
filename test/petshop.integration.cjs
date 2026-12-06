// Exclusivamente el harness CRUD con BD efímera y datos sintéticos.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
module.exports = async function petshop({base, owner, org, otherOrg, ids, adminToken, staffToken, app}) {
  let checks = 0;
  const request = async (method, path, body, status=200, options={}) => {
    const response = await fetch(`${base}/api/v1/petshop${path}`, {method, headers:{'Content-Type':'application/json',Authorization:`Bearer ${adminToken}`,'X-Organization-Id':org,...(method==='POST'?{'Idempotency-Key':randomUUID()}:{}),...options},...(body===undefined?{}:{body:JSON.stringify(body)})});
    const value = response.status===204?null:await response.json();
    assert.equal(response.status,status,`${method} ${path}: ${JSON.stringify(value)}`); checks++; return value;
  };
  const context = (await request('GET','/context')).data;
  assert.equal(Object.keys(context.permissions).length,8);
  assert.ok(context.sedes.some(s=>s.id===ids.sede));
  assert.equal(context.moneda,'COP');
  await request('GET','/context',undefined,401,{Authorization:''});
  assert.deepEqual((await request('GET','/context',undefined,200,{Authorization:`Bearer ${staffToken}`})).data.permissions,{});
  console.log(`OK Petshop: ${checks} comprobaciones HTTP (fundamentos/contexto).`);
};
