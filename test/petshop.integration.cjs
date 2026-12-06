// Exclusivamente el harness CRUD con BD efímera y datos sintéticos.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
module.exports = async function petshop({
  base,
  owner,
  org,
  otherOrg,
  ids,
  adminToken,
  staffToken,
  app,
}) {
  let checks = 0;
  const request = async (method, path, body, status = 200, options = {}) => {
    const response = await fetch(`${base}/api/v1/petshop${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
        'X-Organization-Id': org,
        ...(method === 'POST' ? { 'Idempotency-Key': randomUUID() } : {}),
        ...options,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const value = response.status === 204 ? null : await response.json();
    assert.equal(
      response.status,
      status,
      `${method} ${path}: ${JSON.stringify(value)}`,
    );
    checks++;
    return value;
  };
  const context = (await request('GET', '/context')).data;
  assert.equal(Object.keys(context.permissions).length, 8);
  assert.ok(context.sedes.some((s) => s.id === ids.sede));
  assert.equal(context.moneda, 'COP');
  await request('GET', '/context', undefined, 401, { Authorization: '' });
  assert.deepEqual(
    (
      await request('GET', '/context', undefined, 200, {
        Authorization: `Bearer ${staffToken}`,
      })
    ).data.permissions,
    {},
  );
  const createProduct = async (sku, precio = '2500') =>
    (
      await request(
        'POST',
        '/productos',
        { nombre: `Producto ${sku}`, sku, precio },
        201,
      )
    ).data;
  const product = await createProduct('PS-001');
  await request(
    'POST',
    '/productos',
    { nombre: 'Duplicado', sku: ' ps-001 ', precio: '1' },
    409,
  );
  await request(
    'POST',
    '/productos',
    { nombre: 'Fracción', sku: 'FRA', precio: '1.2' },
    400,
  );
  const other = await request(
    'POST',
    '/productos',
    { nombre: 'Otro tenant', sku: 'PS-001', precio: '50' },
    201,
    { 'X-Organization-Id': otherOrg },
  );
  await request('GET', `/productos/${other.data.id}`, undefined, 404);
  await request('GET', '/productos', undefined, 403, {
    Authorization: `Bearer ${staffToken}`,
  });
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
  }).format(new Date());
  const receipt = {
    producto_id: product.id,
    sede_id: ids.sede,
    cantidad: 10,
    costo_unitario: '1000',
    fecha: day,
    origen: 'inicial',
    motivo: 'Stock inicial sintético',
  };
  const key = randomUUID();
  const initial = await request('POST', '/entradas', receipt, 201, {
    'Idempotency-Key': key,
  });
  assert.deepEqual(
    await request('POST', '/entradas', receipt, 201, {
      'Idempotency-Key': key,
    }),
    initial,
  );
  await request('POST', '/entradas', { ...receipt, cantidad: 11 }, 409, {
    'Idempotency-Key': key,
  });
  await request('POST', '/entradas', { ...receipt, cantidad: 1.2 }, 400);
  await request(
    'POST',
    '/entradas',
    { ...receipt, producto_id: other.data.id },
    404,
  );
  const readStock = async (id = product.id, site = ids.sede) =>
    (await request('GET', `/inventario?producto_id=${id}&sede_id=${site}`))
      .data[0];
  assert.equal((await readStock()).cantidad, 10);
  const adjustment = {
    producto_id: product.id,
    sede_id: ids.sede,
    cantidad: -2,
    motivo: 'Corrección sintética',
  };
  await request('POST', '/ajustes', adjustment, 201);
  await request('POST', '/ajustes', { ...adjustment, cantidad: -9 }, 409);
  await request('POST', '/ajustes', { ...adjustment, cantidad: 0 }, 400);
  assert.equal((await readStock()).cantidad, 8);
  const balance = await readStock();
  await request(
    'PATCH',
    `/inventario/${ids.sede}/${product.id}/umbral`,
    { umbral: 9 },
    200,
    { 'If-Match': `"${balance.version}"` },
  );
  await request(
    'PATCH',
    `/inventario/${ids.sede}/${product.id}/umbral`,
    { umbral: 2 },
    412,
    { 'If-Match': `"${balance.version}"` },
  );
  assert.equal(
    (
      await request(
        'GET',
        `/inventario?sede_id=${ids.sede}&bajo=true&producto_id=${product.id}`,
      )
    ).data.length,
    1,
  );
  const zero = await createProduct('PS-ZERO');
  assert.equal((await readStock(zero.id)).cantidad, 0);
  await request(
    'PATCH',
    `/inventario/${ids.sede}/${zero.id}/umbral`,
    { umbral: 5 },
    200,
    { 'If-Match': '"0"' },
  );
  assert.equal(
    (
      await request(
        'PATCH',
        `/productos/${product.id}`,
        { nombre: 'Nombre nuevo', precio: '3000' },
        200,
        { 'If-Match': '"1"' },
      )
    ).data.precio,
    '3000',
  );
  await request('PATCH', `/productos/${product.id}`, { precio: '1' }, 412, {
    'If-Match': '"1"',
  });
  const movements = (
    await request(
      'GET',
      `/movimientos?producto_id=${product.id}&sede_id=${ids.sede}`,
    )
  ).data;
  assert.equal(movements.length, 2);
  assert.ok(movements.every((m) => m.nombre === 'Producto PS-001'));
  assert.equal(
    movements.find((m) => m.tipo === 'inicial').costo_unitario,
    '1000',
  );
  const { DataSource } = require('typeorm');
  const limited = app.get(DataSource);
  await limited.transaction(async (manager) => {
    await manager.query(
      "SELECT set_config('app.organizacion_id',$1,true),set_config('app.usuario_id',$2,true)",
      [otherOrg, ids.usuario],
    );
    assert.equal(
      (
        await manager.query('SELECT id FROM vet.petshop_producto WHERE id=$1', [
          product.id,
        ])
      ).length,
      0,
    );
  });
  await assert.rejects(
    () =>
      limited.transaction(async (manager) => {
        await manager.query(
          "SELECT set_config('app.organizacion_id',$1,true)",
          [org],
        );
        await manager.query(
          'UPDATE vet.petshop_existencia SET cantidad=999 WHERE organizacion_id=$1',
          [org],
        );
      }),
    (e) => e.driverError?.code === '42501',
  );
  const [siteB] = await owner.query(
    "INSERT INTO vet.sede(organizacion_id,nombre,codigo) VALUES($1,'Petshop B',$2) RETURNING id",
    [org, 'P-' + randomUUID().slice(0, 8)],
  );
  const petUser = randomUUID(),
    petSession = randomUUID();
  await owner.query(
    "INSERT INTO vet.usuario(id,proveedor_identidad,identificador_externo,nombre,email) VALUES($1,'local',$1::uuid::text,'Operador solo Petshop',$2)",
    [petUser, `pet-${petUser}@example.test`],
  );
  const [member] = await owner.query(
    'INSERT INTO vet.membresia(organizacion_id,usuario_id) VALUES($1,$2) RETURNING id',
    [org, petUser],
  );
  const [role] = await owner.query(
    'INSERT INTO vet.rol(organizacion_id,nombre) VALUES($1,$2) RETURNING id',
    [org, `Petshop ${petUser}`],
  );
  const sitePermissions = [
    'petshop.inventory.read',
    'petshop.receipt.create',
    'petshop.stock.adjust',
    'petshop.sale.create',
    'petshop.sale.read',
    'petshop.sale.cancel',
    'petshop.metrics.read',
  ];
  await owner.query(
    'INSERT INTO vet.rol_permiso(organizacion_id,rol_id,permiso_id) SELECT $1,$2,id FROM vet.permiso WHERE codigo=ANY($3::text[])',
    [org, role.id, sitePermissions],
  );
  await owner.query(
    'INSERT INTO vet.asignacion_rol(organizacion_id,membresia_id,rol_id,sede_id) VALUES($1,$2,$3,$4)',
    [org, member.id, role.id, ids.sede],
  );
  await owner.query(
    'INSERT INTO auth.credential(usuario_id,password_hash,platform_admin) SELECT $1,password_hash,false FROM auth.credential WHERE usuario_id=$2',
    [
      petUser,
      JSON.parse(Buffer.from(adminToken.split('.')[1], 'base64url')).sub,
    ],
  );
  await owner.query(
    "INSERT INTO auth.session(id,usuario_id,credential_version,expires_at) VALUES($1,$2,1,now()+interval '1 day')",
    [petSession, petUser],
  );
  const { SignJWT } = await import('jose');
  const petToken = await new SignJWT({ sid: petSession })
    .setProtectedHeader({ alg: 'HS256', typ: 'at+jwt' })
    .setIssuer('integration-api')
    .setAudience('integration')
    .setSubject(petUser)
    .setJti(randomUUID())
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(Buffer.from(process.env.AUTH_JWT_SECRET, 'base64'));
  const scoped = { Authorization: `Bearer ${petToken}` };
  const petContext = (await request('GET', '/context', undefined, 200, scoped))
    .data;
  assert.deepEqual(
    petContext.sedes.map((s) => s.id),
    [ids.sede],
  );
  const clinical = await fetch(`${base}/api/v1/resources`, {
    headers: { ...scoped, 'X-Organization-Id': org },
  });
  assert.deepEqual((await clinical.json()).resources, []);
  await request('GET', '/productos', undefined, 200, scoped);
  await request(
    'POST',
    '/productos',
    { nombre: 'No autorizado', sku: 'NO', precio: '1' },
    403,
    scoped,
  );
  await request(
    'GET',
    `/inventario?sede_id=${siteB.id}`,
    undefined,
    403,
    scoped,
  );
  await request(
    'POST',
    '/entradas',
    { ...receipt, sede_id: siteB.id },
    403,
    scoped,
  );
  const scopedKey = randomUUID();
  await request('POST', '/entradas', { ...receipt, cantidad: 1 }, 201, {
    ...scoped,
    'Idempotency-Key': scopedKey,
  });
  await owner.query(
    "DELETE FROM vet.rol_permiso WHERE organizacion_id=$1 AND rol_id=$2 AND permiso_id=(SELECT id FROM vet.permiso WHERE codigo='petshop.receipt.create')",
    [org, role.id],
  );
  await request('POST', '/entradas', { ...receipt, cantidad: 1 }, 403, {
    ...scoped,
    'Idempotency-Key': scopedKey,
  });
  await assert.rejects(
    () =>
      owner.query(
        'INSERT INTO vet.petshop_existencia(organizacion_id,producto_id,sede_id) VALUES($1,$2,$3)',
        [org, other.data.id, ids.sede],
      ),
    (e) => e.driverError?.code === '23503',
  );
  await assert.rejects(
    () =>
      limited.transaction(async (manager) => {
        await manager.query(
          "SELECT set_config('app.organizacion_id',$1,true)",
          [otherOrg],
        );
        await manager.query(
          "INSERT INTO vet.petshop_producto(organizacion_id,nombre,sku,precio) VALUES($1,'Cruce','CRUCE',1)",
          [org],
        );
      }),
    (e) => e.driverError?.code === '42501',
  );
  // Ventas: pruebas escritas antes del caso de uso.
  const saleProduct = await createProduct('PS-SALE', '1501');
  await request(
    'POST',
    '/entradas',
    { ...receipt, producto_id: saleProduct.id, cantidad: 3, origen: 'entrada' },
    201,
  );
  const saleBody = {
    sede_id: ids.sede,
    lineas: [
      {
        producto_id: saleProduct.id,
        cantidad: 1,
        precio: '1501',
        version_producto: 1,
      },
    ],
  };
  const saleKey = randomUUID();
  const sold = await request('POST', '/ventas', saleBody, 201, {
    'Idempotency-Key': saleKey,
  });
  assert.equal(sold.data.total, '1501');
  assert.equal((await readStock(saleProduct.id)).cantidad, 2);
  assert.deepEqual(
    await request('POST', '/ventas', saleBody, 201, {
      'Idempotency-Key': saleKey,
    }),
    sold,
  );
  await request(
    'POST',
    '/ventas',
    { ...saleBody, lineas: [{ ...saleBody.lineas[0], cantidad: 2 }] },
    409,
    { 'Idempotency-Key': saleKey },
  );
  const oldKey = randomUUID();
  await owner.query(
    "INSERT INTO vet.petshop_operacion(organizacion_id,usuario_id,clave,operacion,request_hash,sede_id,respuesta,creado_en) SELECT organizacion_id,usuario_id,$2,operacion,request_hash,sede_id,respuesta,now()-interval '2 days' FROM vet.petshop_operacion WHERE clave=$1",
    [saleKey, oldKey],
  );
  assert.deepEqual(
    await request('POST', '/ventas', saleBody, 201, {
      'Idempotency-Key': oldKey,
    }),
    sold,
  );
  const concurrentKey = randomUUID();
  const repeated = await Promise.all([
    request('POST', '/ventas', saleBody, 201, {
      'Idempotency-Key': concurrentKey,
    }),
    request('POST', '/ventas', saleBody, 201, {
      'Idempotency-Key': concurrentKey,
    }),
  ]);
  assert.equal(repeated[0].data.id, repeated[1].data.id);
  assert.equal((await readStock(saleProduct.id)).cantidad, 1);
  const race = await Promise.all(
    [1, 2].map(async () => {
      const r = await fetch(`${base}/api/v1/petshop/ventas`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          'X-Organization-Id': org,
          'Idempotency-Key': randomUUID(),
        },
        body: JSON.stringify(saleBody),
      });
      return { status: r.status, body: await r.json() };
    }),
  );
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  assert.equal((await readStock(saleProduct.id)).cantidad, 0);
  await request(
    'POST',
    '/ventas',
    { ...saleBody, sede_id: siteB.id },
    403,
    scoped,
  );
  await request('GET', `/ventas/${sold.data.id}`, undefined, 404, {
    'X-Organization-Id': otherOrg,
  });
  await request('PATCH', `/ventas/${sold.data.id}`, { total: '1' }, 404, {
    'If-Match': '"1"',
  });
  await request(
    'POST',
    '/ventas',
    { ...saleBody, lineas: [saleBody.lineas[0], saleBody.lineas[0]] },
    400,
  );
  await request(
    'PATCH',
    `/productos/${saleProduct.id}`,
    { nombre: 'Nombre cambiado', precio: '9999', activo: false },
    200,
    { 'If-Match': '"1"' },
  );
  assert.equal(
    (await request('GET', `/ventas/${sold.data.id}`)).data.lineas[0].nombre,
    'Producto PS-SALE',
  );
  assert.equal(
    (await request('GET', `/ventas/${sold.data.id}`)).data.lineas[0].precio,
    '1501',
  );
  assert.deepEqual(
    await request('POST', '/ventas', saleBody, 201, {
      'Idempotency-Key': saleKey,
    }),
    sold,
  );
  await request('POST', '/ventas', saleBody, 409);
  const cancelBody = {
      motivo: 'Mercancía devuelta físicamente',
      mercancia_reintegrada: true,
    },
    cancelKey = randomUUID();
  await request(
    'POST',
    `/ventas/${sold.data.id}/anular`,
    { ...cancelBody, mercancia_reintegrada: false },
    400,
    { 'If-Match': '"1"' },
  );
  await request('POST', `/ventas/${sold.data.id}/anular`, cancelBody, 428);
  const cancelled = await request(
    'POST',
    `/ventas/${sold.data.id}/anular`,
    cancelBody,
    201,
    { 'If-Match': '"1"', 'Idempotency-Key': cancelKey },
  );
  assert.equal(cancelled.data.estado, 'anulada');
  assert.deepEqual(
    await request('POST', `/ventas/${sold.data.id}/anular`, cancelBody, 201, {
      'If-Match': '"1"',
      'Idempotency-Key': cancelKey,
    }),
    cancelled,
  );
  await request('POST', `/ventas/${sold.data.id}/anular`, cancelBody, 409, {
    'If-Match': '"1"',
  });
  const [inactiveStock] = await owner.query(
    'SELECT cantidad FROM vet.petshop_existencia WHERE organizacion_id=$1 AND producto_id=$2 AND sede_id=$3',
    [org, saleProduct.id, ids.sede],
  );
  assert.equal(inactiveStock.cantidad, 1);
  const simultaneousKey = randomUUID();
  const simultaneous = await Promise.all([
    request('POST', `/ventas/${repeated[0].data.id}/anular`, cancelBody, 201, {
      'If-Match': '"1"',
      'Idempotency-Key': simultaneousKey,
    }),
    request('POST', `/ventas/${repeated[0].data.id}/anular`, cancelBody, 201, {
      'If-Match': '"1"',
      'Idempotency-Key': simultaneousKey,
    }),
  ]);
  assert.deepEqual(simultaneous[0], simultaneous[1]);
  const winner = race.find((r) => r.status === 201).body.data;
  const voidRace = await Promise.all(
    [1, 2].map(async () => {
      const r = await fetch(
        `${base}/api/v1/petshop/ventas/${winner.id}/anular`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
            'X-Organization-Id': org,
            'If-Match': '"1"',
            'Idempotency-Key': randomUUID(),
          },
          body: JSON.stringify(cancelBody),
        },
      );
      return r.status;
    }),
  );
  assert.deepEqual(voidRace.sort(), [201, 409]);
  assert.equal(
    (
      await owner.query(
        'SELECT cantidad FROM vet.petshop_existencia WHERE organizacion_id=$1 AND producto_id=$2 AND sede_id=$3',
        [org, saleProduct.id, ids.sede],
      )
    )[0].cantidad,
    3,
  );
  assert.equal(
    (
      await owner.query(
        "SELECT count(*)::int AS n FROM vet.petshop_movimiento WHERE organizacion_id=$1 AND producto_id=$2 AND tipo='anulacion'",
        [org, saleProduct.id],
      )
    )[0].n,
    3,
  );
  await owner.query(
    "DELETE FROM vet.rol_permiso WHERE organizacion_id=$1 AND rol_id=$2 AND permiso_id=(SELECT id FROM vet.permiso WHERE codigo='petshop.sale.cancel')",
    [org, role.id],
  );
  await request('POST', `/ventas/${sold.data.id}/anular`, cancelBody, 403, {
    ...scoped,
    'If-Match': '"1"',
  });
  const rollProducts = [
    await createProduct('PS-ROLL-A'),
    await createProduct('PS-ROLL-B'),
  ].sort((a, b) => a.id.localeCompare(b.id));
  for (const p of rollProducts)
    await request(
      'POST',
      '/entradas',
      { ...receipt, producto_id: p.id, cantidad: 2, origen: 'entrada' },
      201,
    );
  const [beforeSales] = await owner.query(
    'SELECT count(*)::int AS n FROM vet.petshop_venta WHERE organizacion_id=$1',
    [org],
  );
  const rollbackKey = randomUUID();
  await owner.query(
    `CREATE FUNCTION vet.petshop_test_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.tipo='venta' AND NEW.producto_id='${rollProducts[1].id}'::uuid THEN RAISE EXCEPTION 'Fallo sintético después del saldo'; END IF; RETURN NEW; END $$; CREATE TRIGGER zz_test_fail BEFORE INSERT ON vet.petshop_movimiento FOR EACH ROW EXECUTE FUNCTION vet.petshop_test_fail();`,
  );
  try {
    await request(
      'POST',
      '/ventas',
      {
        sede_id: ids.sede,
        lineas: rollProducts.map((p) => ({
          producto_id: p.id,
          cantidad: 1,
          precio: p.precio,
          version_producto: p.version,
        })),
      },
      409,
      { 'Idempotency-Key': rollbackKey },
    );
  } finally {
    await owner.query(
      'DROP TRIGGER zz_test_fail ON vet.petshop_movimiento; DROP FUNCTION vet.petshop_test_fail()',
    );
  }
  assert.equal(
    (
      await owner.query(
        'SELECT count(*)::int AS n FROM vet.petshop_venta WHERE organizacion_id=$1',
        [org],
      )
    )[0].n,
    beforeSales.n,
  );
  assert.equal(
    (
      await owner.query('SELECT id FROM vet.petshop_operacion WHERE clave=$1', [
        rollbackKey,
      ])
    ).length,
    0,
  );
  for (const p of rollProducts)
    assert.equal((await readStock(p.id)).cantidad, 2);
  // Métricas: conjunto histórico sintético mayor que una página, sin editar ventas existentes.
  const metricProduct = await createProduct('PS-METRICS', '1');
  for (const site of [ids.sede, siteB.id])
    await request(
      'POST',
      '/entradas',
      {
        ...receipt,
        producto_id: metricProduct.id,
        sede_id: site,
        cantidad: 20000,
        costo_unitario: '0',
      },
      201,
    );
  const metricActor = JSON.parse(
    Buffer.from(adminToken.split('.')[1], 'base64url'),
  ).sub;
  async function historicalSale(when, price, site = ids.sede, quantity = 1) {
    return owner.transaction(async (manager) => {
      await manager.query(
        "SELECT set_config('app.organizacion_id',$1,true),set_config('app.usuario_id',$2,true)",
        [org, metricActor],
      );
      const [v] = await manager.query(
        'INSERT INTO vet.petshop_venta(organizacion_id,sede_id,total,creado_por,creado_en) VALUES($1,$2,$3,$4,$5) RETURNING *',
        [
          org,
          site,
          (BigInt(price) * BigInt(quantity)).toString(),
          metricActor,
          when,
        ],
      );
      await manager.query(
        'INSERT INTO vet.petshop_venta_linea(organizacion_id,venta_id,producto_id,nombre,sku,cantidad,precio,subtotal) VALUES($1,$2,$3,$4,$5,$7,$6,$8)',
        [
          org,
          v.id,
          metricProduct.id,
          metricProduct.nombre,
          metricProduct.sku,
          price,
          quantity,
          (BigInt(price) * BigInt(quantity)).toString(),
        ],
      );
      await manager.query(
        "INSERT INTO vet.petshop_movimiento(organizacion_id,producto_id,sede_id,tipo,cantidad,nombre,sku,motivo,fecha,venta_id,creado_por) VALUES($1,$2,$3,'venta',$9,$4,$5,'Venta sintética histórica',$6,$7,$8)",
        [
          org,
          metricProduct.id,
          site,
          metricProduct.nombre,
          metricProduct.sku,
          new Intl.DateTimeFormat('en-CA', {
            timeZone: 'America/Bogota',
          }).format(new Date(when)),
          v.id,
          metricActor,
          -quantity,
        ],
      );
      return v;
    });
  }
  const historic = [];
  for (let i = 0; i < 30; i++)
    historic.push(
      await historicalSale(
        new Date(Date.parse('2026-01-02T05:00:00Z') + i * 60000).toISOString(),
        '1',
      ),
    );
  await historicalSale('2026-01-02T04:59:59Z', '7');
  await historicalSale('2026-01-03T05:00:00Z', '1');
  await historicalSale('2026-01-03T06:00:00Z', '2');
  await historicalSale('2026-01-02T10:00:00Z', '99', siteB.id);
  await request('POST', `/ventas/${historic[1].id}/anular`, cancelBody, 201, {
    'If-Match': '"1"',
  });
  const metricStock = await readStock(metricProduct.id);
  await request(
    'PATCH',
    `/inventario/${ids.sede}/${metricProduct.id}/umbral`,
    { umbral: 20000 },
    200,
    { 'If-Match': `"${metricStock.version}"` },
  );
  const metrics = (
    await request('GET', '/metricas?desde=2026-01-02&hasta=2026-01-02&limit=1')
  ).data;
  assert.deepEqual(
    [
      metrics.importe,
      metrics.numero_ventas,
      metrics.unidades,
      metrics.ticket_promedio,
    ],
    ['128', '30', '30', '4'],
  );
  assert.equal(metrics.top_productos[0].producto_id, metricProduct.id);
  assert.equal(metrics.top_productos[0].unidades, '30');
  assert.equal(metrics.ventas_recientes.length, 10);
  const localMetrics = (
    await request(
      'GET',
      `/metricas?desde=2026-01-02&hasta=2026-01-02&sede_id=${ids.sede}`,
      undefined,
      200,
      scoped,
    )
  ).data;
  assert.equal(localMetrics.importe, '29');
  assert.equal(localMetrics.numero_ventas, '29');
  assert.equal(localMetrics.unidades, '29');
  await request('GET', `/metricas?sede_id=${siteB.id}`, undefined, 403, scoped);
  await request('GET', '/metricas', undefined, 403, {
    Authorization: `Bearer ${staffToken}`,
  });
  const half = (
    await request(
      'GET',
      `/metricas?desde=2026-01-03&hasta=2026-01-03&sede_id=${ids.sede}`,
    )
  ).data;
  assert.equal(half.importe, '3');
  assert.equal(half.ticket_promedio, '2');
  await historicalSale('2026-01-04T05:00:00Z', '999999999999', ids.sede, 10000);
  const large = (
    await request('GET', '/metricas?desde=2026-01-04&hasta=2026-01-04')
  ).data;
  assert.equal(large.importe, '9999999999990000');
  assert.equal(large.ventas_recientes[0].total, '9999999999990000');
  assert.equal(typeof large.stock_bajo[0].precio, 'string');
  const empty = (
    await request('GET', '/metricas?desde=2025-01-01&hasta=2025-01-01')
  ).data;
  assert.deepEqual(
    [empty.importe, empty.numero_ventas, empty.unidades, empty.ticket_promedio],
    ['0', '0', '0', '0'],
  );
  assert.equal(empty.total_stock_bajo, metrics.total_stock_bajo);
  assert.ok(BigInt(metrics.total_stock_bajo) > 0n);
  await request(
    'GET',
    '/metricas?desde=2026-01-03&hasta=2026-01-02',
    undefined,
    400,
  );
  assert.equal(
    (
      await request(
        'GET',
        '/metricas?desde=2026-01-02&hasta=2026-01-02',
        undefined,
        200,
        { 'X-Organization-Id': otherOrg },
      )
    ).data.importe,
    '0',
  );
  if (process.env.TEST_PETSHOP_BROWSER === 'true') {
    const rootUser = JSON.parse(
        Buffer.from(adminToken.split('.')[1], 'base64url'),
      ).sub,
      renewedSession = randomUUID();
    await owner.query(
      "INSERT INTO auth.session(id,usuario_id,credential_version,expires_at) VALUES($1,$2,1,now()+interval '1 day')",
      [renewedSession, rootUser],
    );
    const renewedToken = await new SignJWT({ sid: renewedSession })
      .setProtectedHeader({ alg: 'HS256', typ: 'at+jwt' })
      .setIssuer('integration-api')
      .setAudience('integration')
      .setSubject(rootUser)
      .setJti(randomUUID())
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(Buffer.from(process.env.AUTH_JWT_SECRET, 'base64'));
    await require('../../superkanes_frontend/test/petshop-browser.cjs')({
      base,
      org,
      otherOrg,
      adminToken,
      site: ids.sede,
      renewedToken,
      petToken,
      petUser,
    });
  }
  console.log(
    `OK Petshop: ${checks} comprobaciones HTTP (contexto, inventario, ventas, concurrencia, anulación y métricas).`,
  );
};
