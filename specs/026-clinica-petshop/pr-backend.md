# PR backend — Petshop interno con inventario y ventas transaccionales

## Problema y resultado

SUPERKANES necesita operar mostrador e inventario por sede sin mezclarlo con historias clínicas. Este incremento añade catálogo organizacional, entradas/iniciales, ajustes auditables, venta atómica, anulación total compensatoria y métricas completas. Mantiene los 47 recursos y contratos clínicos existentes. El acceso Petshop no otorga permisos clínicos.

COP entero y cantidades enteras; precio final sin impuestos calculados. Los importes se transmiten como strings exactos. Venta/stock/líneas/idempotencia se confirman juntos; bloqueos ordenados impiden sobreventa, snapshots preservan historia y replay permanente vuelve a autorizar al operador. No se asignan permisos nuevos automáticamente.

## Base y rango de revisión

- Rama: `026-clinica-petshop`.
- Base exacta: `8b9a2a5e2e69038de5cc0b87ff10bc253412b563` (main local inicial, limpio).
- Revisar únicamente `8b9a2a5e2e69038de5cc0b87ff10bc253412b563..026-clinica-petshop`.
- En la inspección, main local tenía 26 commits propios y origin/main 8 distintos; remoto `3b8014a8d2e15e45b0fab67fcb170ad5d6de06ba`, merge-base `6919847da02fd5ec555cc09008b41eacff8b8ac6`.
- No abrir directamente contra ese origin/main divergente: incluiría trabajo previo ajeno a 026. Primero revisar/reconciliar el baseline como entrega separada y acordar una base que contenga el SHA inicial. Si se requiere portar la funcionalidad, seleccionar solo el rango anterior sobre esa base revisada y repetir verificaciones. No reescribir ni rebasear commits ajenos.

Este documento prepara revisión; no se ha creado PR remoto, publicado ramas ni integrado main. Listado de commits y evidencia en [evidence.md](evidence.md).

## Migración, dependencias y recuperación

1. Revisar el baseline backend previo (incluidas firmas 021/024/025 y sus migraciones).
2. Aplicar aditivamente `Petshop1796600000000` mediante proceso separado de migraciones, sobre respaldo verificado. Tablas producto/existencia/venta/línea/movimiento/operación, RLS organizacional, FKs compuestas, auditoría y restricciones.
3. Integrar API compatible y luego frontend `026-clinica-petshop` basado en `8139c7cca2b3453273f62a15ed81333c2f180bfd`.
4. Asignar explícitamente los ocho permisos por organización/sede; catálogo/precios requiere alcance organizacional.

No hay infraestructura ni dependencias nuevas. HTTP usa `superkanes_app`, EntityManager contextual y no ejecuta migraciones. `down` rechaza eliminación de historia: corregir mediante migración nueva o restaurar respaldo coherente de PostgreSQL/MinIO. Deshabilitar acceso Petshop puede contener una incidencia sin borrar registros.

## Validación

Resultados y comandos reproducibles: [evidence.md](evidence.md) y [quickstart.md](quickstart.md). Incluyen dinero exacto, HTTP/PostgreSQL reales, RLS/FKs/sedes, concurrencia, rollback inyectado, reintentos y snapshots, métricas >25 registros y medianoche Bogotá, flujo Chromium completo y regresiones clínicas. Solo datos sintéticos y servicios locales.

## Límites de revisión

El checklist [integrity-ux.md](checklists/integrity-ux.md) sigue pendiente para revisión humana por autorización explícita del usuario. Convergencia no lo sustituye. No hay ecommerce, pagos, facturación, margen, devoluciones parciales, transferencias ni consumo clínico automático. Ninguna instalación ni producción fue migrada en este trabajo.

Verificación final: build/lint de ambos aprobados; backend 35 unitarias, 4 e2e, 56 comprobaciones de auth; TypeORM/RLS temporal; suite completa 579 HTTP generales +86 Petshop y flujos Chromium/MinIO de clínica, firmas, peluquería y Petshop. Convergencia final sin brechas de implementación; checklist humano pendiente.

Actualización posterior (2026-12-06): por instrucción del usuario, main local avanzó mediante fast-forward a `486dccb`; el incremento ya está integrado localmente. Se conserva el rango original como referencia de revisión remota. Origin/main sigue divergente y no se publicó nada. Ver el registro posterior en evidence.md.

Sincronización posterior solicitada (2026-12-06): se reconciliaron los ocho commits de origin/main con el main local mediante merge que conserva ambos padres. Los únicos conflictos fueron documentales; código, pruebas y constitución 2.9.0 se mantienen. El usuario solicitó publicar main; el rango original de 026 sigue siendo útil para revisar exclusivamente la funcionalidad.
