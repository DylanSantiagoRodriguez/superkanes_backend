# API Petshop — 026

Base `/api/v1/petshop`; JWT/CSRF existentes, `X-Organization-Id` UUID requerido; nunca organización/autor en body. Respuestas `{data: ...}` o listados `{data: [...], page: {next: number|null}}`. Montos como cadenas de dígitos COP, nunca floats. Cantidades enteras JSON. DTO whitelist y forbidNonWhitelisted existentes; rechazar campos desconocidos.

## Permisos

| Código | Alcance | Acción |
|---|---|---|
| petshop.inventory.read | organización/sedes | saldos, movimientos, entradas |
| petshop.product.manage | organización | crear/editar/desactivar y precios |
| petshop.receipt.create | organización/sedes | registrar entradas/inicial |
| petshop.stock.adjust | organización/sedes | ajustes y umbrales |
| petshop.sale.create | organización/sedes | preparar/confirmar venta, disponibilidad |
| petshop.sale.read | organización/sedes | listado y detalle de ventas |
| petshop.sale.cancel | organización/sedes | detalle necesario y anulación |
| petshop.metrics.read | organización/sedes | métricas y sus datos resumidos |

Cualquier permiso Petshop permite catálogo básico. Context devuelve solo códigos/sedes autorizadas; sin `sede.read` clínico implícito. Crear venta permite recuperar su resultado/replay aunque no tenga lectura global de ventas. Cancelar permite consultar ventas de su sede para ejercer acción. Métricas no concede edición. No roles automáticos.

## Lecturas

- `GET /context`: `{data:{permissions: Record<codigo, (uuid|null)[]>, sedes:[{id,nombre}], moneda:'COP', zona_horaria:'America/Bogota'}}`. Sin permisos: vacío, no excepción de datos clínicos.
- `GET /productos?search=&activo=true|false&offset=0&limit=25`: catálogo paginado. `GET /productos/:id`: producto/version para revisión.
- `GET /inventario?sede_id=&producto_id=&search=&bajo=true&offset=&limit=`: inventory.read; sale.create y stock.adjust también pueden consultar disponibilidad/umbrales de sus sedes. Incluye activos sin fila saldo (cero/umbral cero/version 0). `activo=false` permite inactivos.
- `GET /movimientos?sede_id=&producto_id=&tipo=&desde=YYYY-MM-DD&hasta=YYYY-MM-DD&search=&offset=&limit=`: inventory.read; rango por fecha efectiva. `GET /entradas` mismo listado restringido a inicial/entrada, accesible inventory.read o receipt.create en sus sedes.
- `GET /ventas?sede_id=&estado=confirmada|anulada&desde=&hasta=&offset=&limit=`: sale.read o sale.cancel; fecha de confirmación días Bogotá. `GET /ventas/:id`: cabecera, líneas, anulación con mismos permisos (o creador con sale.create en sede).
- `GET /metricas?sede_id=&desde=&hasta=`: metrics.read, filtros/defaults FR-020. Resumen numérico, top 10, ventas recientes 10 y listado de stock bajo actual. Conteo/sumas sobre totalidad; top por producto, etiqueta actual, snapshots en detalle. Stock bajo paginado en Inventario, panel muestra primeros 10 y total global exacto de combinaciones producto/sede; no se deduplica un producto bajo en dos sedes.

Filtro sede explícito sin permiso retorna 403; filtro de producto ajeno no revela resultados. Omitir sede limita a unión de sedes de la acción. Page limit 1–100, offset entero >=0; orden estable creado_en/id o nombre/id. No cursores arbitrarios SQL.

## Escrituras

Todas las altas/acciones POST requieren Idempotency-Key UUID. Repetición exitosa responde mismo status/body de negocio. Misma clave con carga distinta: 409. Replay autoriza de nuevo, sin expiry; If-Match via `expectedVersion` existente admite entero entre comillas, 428 ausente, 412 obsoleto.

| Método/ruta | Entrada | Permiso |
|---|---|---|
| POST /productos | nombre, sku, descripcion?, precio (string), activo? | product.manage org |
| PATCH /productos/:id | campos modificables anteriores, al menos uno; If-Match | product.manage org |
| PATCH /inventario/:sede/:producto/umbral | umbral entero; If-Match (0 si inexistente) | stock.adjust sede |
| POST /entradas | producto_id,sede_id,cantidad,costo_unitario (string),fecha,origen:entrada/inicial,motivo | receipt.create sede |
| POST /ajustes | producto_id,sede_id,cantidad (delta),motivo | stock.adjust sede |
| POST /ventas | sede_id,lineas:[{producto_id,cantidad,precio (string),version_producto}] | sale.create sede |
| POST /ventas/:id/anular | motivo,mercancia_reintegrada:true; If-Match | sale.cancel sede |

POST 201; PATCH 200. Validaciones/límites en spec/model. Venta valida precio/versión de catálogo y recalcula subtotal/total; nunca acepta total cliente. No endpoints DELETE/edición genérica de saldo, líneas, movimientos o ventas. Umbral no cambia stock.

Errores: 400 DTO/formato/rangos; 401 sesión; 403 permiso/sede; 404 recurso inaccesible/ajeno; 409 `PETSHOP_STOCK_INSUFFICIENT`, `PETSHOP_PRODUCT_CHANGED`, `PETSHOP_PRODUCT_INACTIVE`, `PETSHOP_SALE_VOIDED`, `PETSHOP_IDEMPOTENCY_CONFLICT`; 412 versión, 428 falta If-Match; 503 indisponible. Restricciones SQL pasan por filtro existente sin exponer consultas.

## Reintento y UI

Snapshot de payload+clave por intento. Respuesta incierta (red/timeout/5xx): conservarlo, bloquear modificación/abandono que descarte resultado y ofrecer recuperar/reintentar exactamente la operación. Error definitivo 4xx permite revisar/corregir, con una clave nueva al crear nueva carga. Si ya hubo resultado incierto, 401/403/404/429 o conflicto de clave durante recuperación conservan el intento original: una denegación no demuestra que la primera escritura haya fallado. Producto cambiado exige refrescar precio/version explícitamente. Mostrar mensaje de anulaciones: aplica solo si toda mercancía permanece o ha vuelto físicamente. No mostrar costos como utilidad.
