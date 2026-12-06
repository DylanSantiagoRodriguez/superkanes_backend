# Tasks: SUPERKANES — Clínica y Petshop

**Input**: `superkanes_backend/specs/026-clinica-petshop/`
**Prerequisites**: spec, plan, research, data-model, contracts, quickstart. Rutas desde workspace SUPERKANES.

## Phase 1: Preparación específica

- [x] T001 Registrar bases, inspección, Node24, constitución y decisiones en superkanes_backend/specs/026-clinica-petshop/evidence.md y conservar commits previos (FR-021).
- [x] T002 Validar artefactos y calidad, registrar análisis/gate de checklists en superkanes_backend/specs/026-clinica-petshop/evidence.md (FR-001–023, SC-001–006).

## Phase 2: Fundamentos

- [x] T003 Escribir pruebas de límites exactos, rechazo de fracciones y promedio half-up en superkanes_backend/src/modules/petshop/petshop-money.spec.ts antes de utilidades (FR-011–013).
- [x] T004 Crear superkanes_backend/src/modules/petshop/petshop-money.ts y petshop.dto.ts: montos string, precio/costo 0–999999999999, total 0–9999999999999999, cantidades enteras 1–1000000000, ajustes magnitud 1–1000000000, motivo 3–500, nombre 1–160, SKU uppercase trim 1–64, descripción nullable hasta 2000, whitelist, fechas válidas y paginación 1–100 (FR-004/006–008/010–013/017/022).
- [x] T005 Añadir superkanes_backend/src/database/migrations/1796600000000-petshop.ts con producto/existencia/venta/línea/movimiento/operación, FKs compuestas, UUID auditable, RLS, inmutabilidad, saldo y umbral 0–1000000000, unicidad SKU y movimiento compensatorio, precio numeric(12,0), subtotal/total numeric(16,0), trigger saldo sin UPDATE API, recuperación no destructiva; registrar en src/database/migration-data-source.ts (FR-004–009/014–017/021/023).
- [x] T006 Definir entidades explícitas de las seis tablas en superkanes_backend/src/modules/petshop/entities/petshop.entities.ts y módulo en petshop.module.ts, registrarlo en src/app.module.ts sin exponer CRUD (FR-021).
- [x] T007 Implementar permisos/scopes/sedes e idempotencia permanente con bloqueo/hash/replay autorizado en superkanes_backend/src/modules/petshop/petshop-access.service.ts y petshop-permissions.ts; añadir códigos a src/resources/resource-registry.ts conservando 47 recursos (FR-002/015/018/021).

## Phase 3: User Story 1 - Separar navegación (Priority: P1)

**Goal**: sesión/organización comunes, dominios autorizados y administración compartida.
**Independent Test**: usuarios clínica/petshop/mixto y cambio de organización con formulario.

- [x] T008 [US1] Preparar escenarios de permisos/contexto en superkanes_backend/test/petshop.integration.cjs, invocados desde test/crud.integration.cjs antes de desactivar membresía; fixtures propios (FR-002/018, SC-003/006).
- [x] T009 [US1] Exponer GET context con acciones/sedes autorizadas en superkanes_backend/src/modules/petshop/petshop.controller.ts y petshop-access.service.ts (FR-002/018).
- [x] T010 [US1] Crear cliente/tipos Petshop en superkanes_frontend/src/features/petshop/api.ts y types.ts sobre shared/api/http.ts, con códigos recuperables, abort y expiración existente (FR-003/022).
- [x] T011 [US1] Integrar selector de área, primera sección autorizada, administración común incluida sede y reset por organización en superkanes_frontend/src/features/workspace/Workspace.tsx y model.ts, shared/layout/AppShell.tsx, preservando render clínico y guard (FR-001–003/018, SC-006).

## Phase 4: User Story 2 - Catálogo, recepción e inventario (Priority: P1)

**Goal**: existencias auditables por sede y catálogo compartido.
**Independent Test**: entrada/inicial, ajustes, consultas, conflicto y snapshots.

- [x] T012 [US2] Escribir escenarios entradas/ajustes, idempotencia, scopes, FKs y RLS contra PostgreSQL en superkanes_backend/test/petshop.integration.cjs (FR-004–009/015/018/021/023, SC-001/003/004).
- [x] T013 [US2] Implementar catálogo y patch versionado en superkanes_backend/src/modules/petshop/petshop-catalog.service.ts y endpoints en petshop.controller.ts: validaciones T004, no DELETE, filtro activo/search/page (FR-004/009/023).
- [x] T014 [US2] Implementar entradas/inicial/ajustes, snapshots y autoría, saldo por ledger, bloqueo ordenado y umbral versionado en superkanes_backend/src/modules/petshop/petshop-inventory.service.ts y petshop.controller.ts (FR-005–009/015/021/023).
- [x] T015 [US2] Implementar consultas paginadas de inventario/entradas/movimientos con filtros, cero sin fila, umbral bajo y scopes en superkanes_backend/src/modules/petshop/petshop-inventory.service.ts (FR-005/008/018).
- [x] T016 [US2] Implementar Productos y formularios versionados en superkanes_frontend/src/features/petshop/Products.tsx y Petshop.module.css (FR-004/009/022/023).
- [x] T017 [US2] Implementar Inventario, movimientos, umbrales y ajustes con permiso/motivo en superkanes_frontend/src/features/petshop/Inventory.tsx (FR-005/007/008/022/023).
- [x] T018 [US2] Implementar Entradas/inicial y reintento seguro con datos preservados en superkanes_frontend/src/features/petshop/Receipts.tsx y form-state.ts (FR-006/009/015/022).
- [x] T019 [US2] Verificar unidad y HTTP/BD de catálogo/recepción y registrar resultados en superkanes_backend/specs/026-clinica-petshop/evidence.md antes de commit coherente (SC-001/003/004).

## Phase 5: User Story 3 - Mostrador y anulación (Priority: P1)

**Goal**: venta atómica sin sobreventa y anulación compensatoria única.
**Independent Test**: múltiples líneas, última unidad, respuesta perdida, fallo parcial y anulación repetida.

- [x] T020 [US3] Escribir pruebas concurrentes/rollback/estado/snapshots/replay >24h y revocación de permisos en superkanes_backend/test/petshop.integration.cjs (FR-009–018/021/023, SC-002–004).
- [x] T021 [US3] Implementar confirmar venta, bloqueo ordenado, validación precio/version/cantidad, total exacto, snapshot y ledger en superkanes_backend/src/modules/petshop/petshop-sales.service.ts (FR-010–016).
- [x] T022 [US3] Implementar listado/detalle/anulación total con motivo y mercancia_reintegrada:true, If-Match y compensación única en superkanes_backend/src/modules/petshop/petshop-sales.service.ts y petshop.controller.ts (FR-016–018/023).
- [x] T023 [US3] Implementar carrito con búsqueda/cantidad/disponibilidad/total exacto y snapshot de intento incierto en superkanes_frontend/src/features/petshop/Sales.tsx y form-state.ts, conservando draft al renovar sesión (FR-003/010–015/022).
- [x] T024 [US3] Implementar historial/detalle/anulación y errores recuperables en superkanes_frontend/src/features/petshop/Sales.tsx, con aviso físico explícito y permisos independientes (FR-016–018/022/023).
- [x] T025 [US3] Ejecutar escenarios T020 de venta/anulación reales y registrar comandos/resultados en superkanes_backend/specs/026-clinica-petshop/evidence.md antes del commit de ventas (SC-001–004).

## Phase 6: User Story 4 - Panel y métricas (Priority: P2)

**Goal**: agregaciones reales completas, fechas Bogotá y sedes autorizadas.
**Independent Test**: >25 ventas, dos sedes, medianoche, anulaciones, cero y stock bajo actual.

- [x] T026 [US4] Escribir fixtures/agregados esperados y límites temporales en superkanes_backend/test/petshop.integration.cjs (FR-019/020, SC-005).
- [x] T027 [US4] Implementar sumas/conteo/unidades/ticket exacto/top/recientes/stock bajo con scopes y fechas en superkanes_backend/src/modules/petshop/petshop-metrics.service.ts y petshop.controller.ts; no duplicar totales por joins (FR-019/020).
- [x] T028 [US4] Implementar panel/filtros/estados vacíos y etiqueta de stock actual en superkanes_frontend/src/features/petshop/Dashboard.tsx y PetshopWorkspace.tsx (FR-019/020/022).
- [x] T029 [US4] Ejecutar métricas sobre conjunto completo real y registrar resultados en superkanes_backend/specs/026-clinica-petshop/evidence.md antes del commit de panel (SC-005).

## Phase 7: Verificación y entrega

- [x] T030 Crear y ejecutar superkanes_frontend/test/petshop-browser.cjs desde harness backend: UI→PostgreSQL completo, pérdida real de respuesta, stock insuficiente, móvil, guard, renovación y organización con respuesta tardía (SC-001/002/006).
- [x] T031 Ejecutar build/lint ambos, unit/e2e/auth backend y CRUD con fixtures locales, regresiones clínica/peluquería/firmas; registrar fallos/soluciones/omisiones en superkanes_backend/specs/026-clinica-petshop/evidence.md (SC-001–006).
- [x] T032 Documentar uso/permisos/migración/recuperación en superkanes_backend/README.md y superkanes_frontend/README.md, y descripciones PR con bases y dependencias en superkanes_backend/specs/026-clinica-petshop/pr-backend.md y pr-frontend.md (FR-021).
- [x] T033 Ejecutar converge sobre spec/plan/tasks, resolver brechas mediante nuevas tareas sin marcar pendientes terminadas y registrar resultado en superkanes_backend/specs/026-clinica-petshop/evidence.md (FR-001–023, SC-001–006).
- [x] T034 Revisar staged explícito y commits periódicos, estados finales independientes y rangos de revisión en superkanes_backend/specs/026-clinica-petshop/evidence.md sin merge/publicación (FR-021).

## Dependencies & Execution Order

T001–007 preceden historias. US1 prepara navegación/contexto; US2 precede US3 por catálogo/stock; US3 precede US4 por ventas. Dentro de historia, pruebas primero y backend antes de UI dependiente. T030–034 cierran después de todas. No tareas [P] en esta secuencia: los servicios/endpoints, harness y navegación comparten archivos; ejecutar cambios secuencialmente. Investigación sí se hizo en paralelo conforme plan, sin código. Lecturas y verificaciones independientes pueden correr simultáneas.

## Implementation Strategy

Entregas revisables: documentación; fundamentos/contexto/navegación; catálogo y recepción; venta/anulación; métricas; verificación/convergencia. Cada unidad coherente y verificada se comitea en su repositorio con archivos explícitos; documentación/evidencia canónica en backend. Primer incremento funcional US1+US2, pero el encargo exige todas las historias. No sustituir tests por casillas. Checklist personalizado pertenece al revisor.

## Phase 8: Convergence

- [x] T035 Completar regresión clínica/almacenamiento/navegador reparando selección explícita de organización de fixtures y retorno al listado de pacientes en superkanes_frontend/test/*-browser.cjs; resolver cualquier fallo restante y registrar la suite completa sin omisiones en superkanes_backend/specs/026-clinica-petshop/evidence.md per SC-006, T031, Constitution 4/8 (partial, HIGH).
