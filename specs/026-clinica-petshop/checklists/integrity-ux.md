# Integrity & UX Checklist: SUPERKANES — Clínica y Petshop

**Purpose**: Revisar claridad/completitud de integridad y operación de mostrador.
**Created**: 2026-12-06
**Feature**: [spec.md](../spec.md)
**Review Ownership**: El revisor marca `[x]` al aprobar calidad de requisitos; no certifica implementación. Esta generación deja todas las marcas pendientes.

## Alcance y aceptación

- [ ] CHK001 ¿Están delimitadas áreas, administración común y exclusiones sin redefinir Clínica? [Completeness, Spec §FR-001]
- [ ] CHK002 ¿Cada historia define actores, resultado observable y rechazo recuperable? [Measurability, Spec §User Scenarios & Testing]
- [ ] CHK003 ¿Están definidos moneda, precisión, límites, redondeo, impuestos y fracciones sin supuestos contables? [Clarity, Spec §FR-011–013]

## Organización, permisos y datos

- [ ] CHK004 ¿Se distingue permiso de catálogo organizacional de operaciones por sede y acceso clínico? [Consistency, Spec §FR-002/018]
- [ ] CHK005 ¿Están especificados campos obligatorios, autoría del servidor y unicidad del SKU? [Completeness, Spec §FR-004/009]
- [ ] CHK006 ¿Son explícitos origen inicial, ajustes, motivos e inmutabilidad del historial? [Clarity, Spec §FR-006–009]
- [ ] CHK007 ¿La regla de anulación exige retorno físico y reposición única sin devoluciones parciales? [Coverage, Spec §FR-017]
- [ ] CHK008 ¿Están documentados atomicidad, última unidad concurrente y rollback sin datos parciales? [Coverage, Spec §FR-014, US3/AC2/AC4]
- [ ] CHK009 ¿La idempotencia define alcance, duración, carga diferente y autorización del replay? [Clarity, Spec §FR-015]
- [ ] CHK010 ¿Se describen versiones obsoletas y precio cambiado sin sustituciones silenciosas? [Consistency, Spec §FR-014/023]

## Experiencia e integración

- [ ] CHK011 ¿Se especifican recuperación de respuesta perdida y conservación de carrito/borrador? [Coverage, Spec §FR-015/022]
- [ ] CHK012 ¿Se define limpieza de datos y protección de cambios al cambiar área/organización? [Coverage, Spec §FR-003]
- [ ] CHK013 ¿Están definidos estados de carga/vacío/error, teclado, etiquetas y foco? [Completeness, Spec §FR-022]
- [ ] CHK014 ¿Las fórmulas, zona horaria, límites temporales y anulaciones son inequívocos? [Clarity, Spec §FR-019/020]
- [ ] CHK015 ¿Se distingue stock bajo actual de métricas por período e importe de utilidad? [Consistency, Spec §FR-020]
- [ ] CHK016 ¿Los criterios incluyen datos reales completos, aislamiento y regresión sin equiparar mocks con integración? [Measurability, Spec §SC-001–006]

## Notes

Profundidad estándar, foco en integridad y UX, revisor de PR antes de implementación/revisión. Incorpora requisitos explícitos de concurrencia, rollback, permisos, historial y pérdidas de respuesta. `$speckit-implement` consulta estado y no modifica marcas.
