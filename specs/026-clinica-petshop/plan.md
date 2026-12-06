# Implementation Plan: SUPERKANES — Clínica y Petshop

**Branch**: `026-clinica-petshop` (ambos) | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)
**Input**: `superkanes_backend/specs/026-clinica-petshop/spec.md`

## Summary

Añadir módulo interno Petshop y navegación de área conservando Clínica. Casos de uso específicos evitan CRUD de stock/ventas. El saldo es una proyección transaccional de movimientos, el dinero usa enteros exactos y las operaciones conservan snapshot e idempotencia permanente.

## Technical Context

- TypeScript, Node 24.23.0 disponible; NestJS 11, React 19/Vite, PostgreSQL/TypeORM y validadores existentes. Sin dependencias nuevas.
- `/api/v1/petshop`, JWT existente y `X-Organization-Id`; `ResourceAccessService.run` con su EntityManager exclusivamente.
- Idempotency-Key UUID y hash canónico por organización/usuario/operación; tabla propia permanente, sin alterar expiración clínica de 24h. If-Match existente para producto/umbral/anulación.
- Montos JSON como cadenas de dígitos, BigInt en cálculo, PostgreSQL numeric; cantidades enteras. COP sin impuestos calculados; solo promedio half-up.
- Tablas aditivas con RLS, FKs compuestas, auditoría, estados/columnas inmutables. Nuevos permisos en catálogo existente y `permissionCodes`, sin agregarlos al CRUD genérico ni conceder roles automáticamente.
- Frontend: API sobre transporte compartido y nuevo feature `petshop`; AppShell/workspace y guard existente. Mantener key por organización y no por token renovable.
- Tests: Jest, harness CRUD de PostgreSQL/HTTP real y Playwright existentes. Solo fixtures sintéticos y loopback; no servicios productivos.

## Constitution Check

Pre-diseño y post-diseño: conforme a 2.9.0. Alcance autorizado en 026; no cambia contratos 001–025. Permisos/organización/sede revalidados dentro de transacción; FKs/RLS como segunda frontera. Saldo solo mediante ledger, snapshots inmutables, venta/anulación atómicas, no sobreventa, replay sin duplicados. Migración nueva y recuperación no destructiva; synchronize/migrationsRun siguen false. Pruebas reales obligatorias para aislamiento y concurrencia; checklist/converge no sustituyen ejecución. No excepciones nuevas de stack ni dependencias.

## Project Structure

### Documentation (this feature)

`superkanes_backend/specs/026-clinica-petshop/`: spec, plan, research, data-model, contracts/api.md, quickstart, tasks, evidence, checklists, pr-backend, pr-frontend.

### Source Code (workspace root: SUPERKANES/)

- Backend nuevo: `src/modules/petshop/{petshop.module.ts,petshop.controller.ts,petshop.service.ts,petshop.dto.ts,petshop-money.ts,petshop-permissions.ts,entities/petshop.entities.ts}`; separar inventario/ventas/reportes en servicios si el tamaño lo requiere, compartiendo autorización y transacción.
- Backend existente: `src/app.module.ts`, `src/resources/resource-registry.ts`, `src/database/migration-data-source.ts`; migración nueva `src/database/migrations/1796600000000-petshop.ts`. No editar SQL histórico.
- Tests: `src/modules/petshop/petshop-money.spec.ts`, `test/petshop.integration.cjs`, punto de invocación en `test/crud.integration.cjs`.
- Frontend nuevo: `src/features/petshop/{api.ts,types.ts,PetshopWorkspace.tsx,Products.tsx,Inventory.tsx,Receipts.tsx,Sales.tsx,Dashboard.tsx,Petshop.module.css}` y utilidades/formulario compartido dentro del feature según necesidad.
- Frontend existente: `features/workspace/{Workspace.tsx,model.ts}`, `shared/layout/AppShell.tsx`, `shared/api/http.ts`, iconos. `test/petshop-browser.cjs` para flujo real.

**Structure Decision**: nuevo dominio bajo modules con entidades explícitas; servicios específicos, no 47 recursos adicionales genéricos. Reutilizar auth/access, rol/permiso, guard, componentes y transporte; no mover módulos clínicos. Entradas son movimientos de tipo entrada/inicial, evitando una segunda fuente de verdad.

## Contratos y datos afectados

Ver [contracts/api.md](contracts/api.md) y [data-model.md](data-model.md). Nuevos endpoints de capacidades/sedes, catálogo, inventario/umbral, movimientos/entradas/ajustes, ventas/detalle/anulación y métricas. Errores de stock/precio/estado/idempotencia con códigos recuperables sin detalles internos. Organización y autor siempre del servidor.

Orden transaccional: autorizar acción/sede → bloqueo idempotente por org/usuario/clave → replay autorizado → validar relaciones/versiones → bloquear productos y saldos en orden determinista → calcular/escribir → guardar resultado. Bloqueos de filas y restricciones impiden sobreventa. El trigger de movimiento aplica delta al saldo y devuelve saldo posterior; API no recibe permiso para sobrescribir cantidad. Anulación bloquea venta, verifica If-Match y transición, compensa en la misma transacción; unicidad por línea/tipo impide duplicar.

## Verificación

Node 24 mediante PATH explícito. Build/lint ambos, unit/e2e backend, suites auth/CRUD con BD temporal local; flags de storage/navegador cuando servicios locales estén disponibles. Dinero sin pérdida, entradas/ajustes, reintentos >24h, respuesta perdida, concurrencia, rollback inyectado en pruebas, devolución única, RLS/relaciones/sedes, snapshots, métricas >25 filas y medianoche Bogotá, navegación/session renew/reset por org, flujo UI hasta PostgreSQL y regresión clínica. Resultados y omisiones reales en evidence.

## Complexity Tracking

Sin excepciones. Tabla idempotente propia justificada por duración de garantía comercial distinta del CRUD clínico. Saldo materializado solo para control concurrente; ledger sigue siendo trazabilidad. Trigger con privilegio acotado exige organización de sesión explícita y no expone función pública de sobrescritura.
