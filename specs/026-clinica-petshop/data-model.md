# Modelo de datos — 026

Todas las tablas en esquema `vet`, prefijo `petshop_`, `id uuid`, `organizacion_id uuid` y RLS `organizacion_id = app.organizacion_id`. FKs tenant compuestas. Auditoría existente con UUID. No registrar nuevas tablas en CRUD. Migración `1796600000000-petshop.ts`, recuperación por migración correctiva/respaldo; down destructivo bloqueado.

## producto

- `nombre varchar(160)` requerido y no vacío, `sku varchar(64)` uppercase/trim y único por organización, `descripcion varchar(2000)` nullable.
- `precio numeric(12,0)` entre 0 y 999999999999; `activo boolean` true; metadata completa creado/actualizado fecha/usuario, `version integer` positiva, trigger existente.
- No DELETE. Precio/nombre/SKU actuales no reescriben snapshots.

## existencia

- `producto_id`, `sede_id`, únicos junto a organización; FKs compuestas a producto/sede.
- `cantidad integer` entre 0 y 1000000000, default 0; `umbral integer` mismo rango/default 0; metadata/version.
- API puede crear fila vacía/configurar umbral; no escribir cantidad. Trigger de movimiento aplica variaciones con privilegio limitado.
- Todo movimiento incrementa versión del saldo; por ello una edición de umbral obsoleta puede recibir 412 si hubo una venta/entrada. Un saldo inexistente se representa con cantidad/umbral cero y versión 0; If-Match 0 crea la configuración, con carrera serializada.

## venta

- `sede_id`, `creado_por`, `creado_en` servidor; `total numeric(16,0)` entre 0 y 9999999999999999, `estado` confirmada/anulada, `version` 1 al crear.
- Anulación: `anulada_por`, `anulada_en`, `motivo_anulacion varchar(500)` 3–500, todos presentes solo si anulada. Solo transición confirmada → anulada; versión +1. Resto inmutable; sin DELETE.
- FK compuesta `(organizacion_id,id,sede_id)` para origen de movimientos.

## venta_linea

- `venta_id`, `producto_id`, `nombre varchar(160)`, `sku varchar(64)`, `cantidad integer` 1–1000000000, `precio numeric(12,0)`, `subtotal numeric(16,0)` = cantidad × precio.
- Producto único por venta; máximo 100 líneas validado en caso de uso. Snapshot inmutable y FKs organización/venta/producto; sin UPDATE/DELETE.

## movimiento

- `producto_id`, `sede_id`, `tipo` inicial/entrada/ajuste/venta/anulacion; `cantidad integer` delta con magnitud 1–1000000000; `saldo_posterior integer` calculado por trigger.
- `nombre`, `sku` snapshots; `motivo varchar(500)` requerido 3–500; `creado_por`, `creado_en` servidor.
- `fecha date` efectiva: entrada/inicial aportada no futura, otros fecha Bogotá del registro; `costo_unitario numeric(12,0)` requerido solo entrada/inicial y no negativo.
- `venta_id` nullable, obligatorio solo venta/anulacion; referencias compuestas a venta+sede y línea producto de la venta. Unicidad venta/producto/tipo para salidas/compensatorios; cantidad vinculada a línea original con signo adecuado.
- Inicial/entrada/anulacion positivos, venta negativa, ajuste no cero. Inmutable. Entradas consultan este ledger filtrando inicial/entrada; no tabla de recepción redundante.

## operacion

- `usuario_id`, `clave uuid`, únicos con organización; `operacion text`, `request_hash char(64)`, `sede_id` nullable, `respuesta jsonb`, `creado_en`.
- Sin expiry. RLS además restringe usuario de contexto. Insert/read, sin UPDATE/DELETE. Bloqueo advisory org/usuario/clave evita carreras. Hash canónico incluye ruta/operación, payload validado e If-Match cuando aplica.
- Catálogo/entrada/ajuste/venta/anulación usan esta tabla; revalidar permiso/sede antes del replay. No registrar clave/token sensible en logs.

## Integridad y secuencia

En venta: autorizar sede, idempotencia, bloquear productos por UUID ordenado, validar versiones/precios/activo; bloquear o crear saldos en el mismo orden; calcular total; insertar cabecera/líneas/movimientos. Trigger saldo impide negativo y límite superior. Cualquier fallo revierte todo. En anulación: bloquear venta, replay antes de precondición obsoleta, validar estado/version, compensar líneas ordenadas y cambiar estado en la misma transacción. No cambiar precio/costo histórico ni crear partidas clínicas.
