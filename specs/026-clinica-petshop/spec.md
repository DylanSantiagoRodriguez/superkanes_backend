# Feature Specification: SUPERKANES — Clínica y Petshop

**Feature Branch**: `026-clinica-petshop` en ambos repositorios
**Created**: 2026-12-06
**Status**: Ready for planning
**Input**: Separar incrementalmente Clínica y Petshop interno con catálogo, inventario por sede, entradas, ventas de mostrador, anulación total y métricas. Entregar con ramas/commits locales y pruebas integrales; sin publicar ni integrar a main.

## Alcance del cambio

- **Área**: Petshop y selección de área en el workspace existente.
- **Actor y contexto**: personal autenticado de organización activa, membresía y permisos por acción/sede; excepción explícita del administrador de plataforma existente.
- **Comportamiento actual comprobado**: Clínica contiene agenda, mascotas, tutores, historias, vacunación y peluquería. Hay sesión, contexto organizacional, administración común y protección de cambios pendientes. No hay circuito comercial ni reglas monetarias reutilizables.
- **Comportamiento esperado**: Clínica conserva sus flujos y Petshop ofrece Panel, Productos, Inventario, Entradas y Ventas dentro de la misma aplicación. Administración de usuarios, organizaciones y sedes permanece común.
- **Incluye**: catálogo organizacional, precios, activación/desactivación, saldo/umbral por sede, entradas, stock inicial, ajustes auditables, venta sin mascota/tutor, anulación total y métricas reales.
- **Fuera de alcance**: ecommerce, catálogo público, checkout, pagos, envíos, facturación electrónica, contabilidad, margen/valoración, proveedores como módulo, compras automatizadas, transferencias entre sedes, devoluciones parciales, cambios, integración con prescripciones/consumos clínicos, microservicios y reorganizaciones masivas. No hay descuentos ni precio manual en el carrito: cambiar precios requiere administrar catálogo.

## Clarifications

### Session 2026-12-06

- Q: ¿Qué moneda y precisión deben usar precios, costos y totales? → A: COP, pesos enteros; rechazar decimales y redondear solo ticket promedio al peso más cercano, mitades hacia arriba.
- Q: ¿Cómo se tratan impuestos en el MVP? → A: Precio final ingresado; sin cálculo ni desglose de impuestos.
- Q: ¿Se admiten cantidades fraccionarias? → A: Solo unidades enteras en el MVP.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Elegir área con los permisos correspondientes (Priority: P1)

Como integrante autorizado necesito elegir Clínica o Petshop conservando sesión y organización para trabajar sin mezclar dominios.

**Why this priority**: separación sin regresiones clínicas.
**Independent Test**: cuentas clínica, petshop, mixta y sin permisos, dos organizaciones y dos sedes.

**Acceptance Scenarios**:

1. **Given** acceso mixto, **When** cambio de área, **Then** conservo sesión/organización y solo veo secciones autorizadas; Clínica incluida peluquería mantiene su funcionamiento.
2. **Given** acceso solo Petshop, **When** abro el workspace o intento consultar datos clínicos, **Then** veo Petshop y se rechaza la consulta clínica sin revelar datos.
3. **Given** formulario modificado, **When** navego, cambio organización o cierro sesión/pestaña, **Then** actúa la protección de cambios pendientes y cancelar conserva el formulario.
4. **Given** cambio organizacional confirmado, **When** llegan respuestas anteriores, **Then** no reaparecen datos, carrito, selecciones ni mensajes de la organización anterior.

### User Story 2 - Administrar productos y recibir mercancía (Priority: P1)

Como responsable necesito registrar productos y entradas para conocer existencias por sede y conservar su origen.

**Why this priority**: establece la trazabilidad necesaria para vender.
**Independent Test**: crear producto, recibir dos entradas en una sede y otra en otra sede, consultar, ajustar con motivo y desactivar.

**Acceptance Scenarios**:

1. **Given** permiso de catálogo, **When** creo un producto, **Then** pertenece a mi organización y su SKU es único en ella, incluso entre inactivos; otra organización puede usar el mismo SKU.
2. **Given** permiso de recepción en sede, **When** registro producto/cantidad/costo/fecha, **Then** aumenta solo ese saldo y queda entrada con usuario y datos históricos.
3. **Given** respuesta perdida, **When** reintento la misma entrada, **Then** recupero el resultado original sin duplicar recepción ni stock.
4. **Given** permiso de ajuste, **When** registro variación con motivo, **Then** queda movimiento independiente; si genera saldo negativo se rechaza todo. El stock inicial se registra como entrada de origen inicial.
5. **Given** historial existente, **When** cambio nombre/precio o desactivo el producto, **Then** se conserva el historial; inactivo no admite nuevas entradas ni ventas, pero sigue consultable y ajustable.
6. **Given** sede/organización ajena, **When** consulto o escribo, **Then** no se revelan ni modifican datos fuera de mi alcance.

### User Story 3 - Vender y anular totalmente (Priority: P1)

Como operador necesito buscar productos, elegir cantidades, revisar disponibilidad/precios/total y confirmar sin mascota ni tutor.

**Why this priority**: operación central del mostrador.
**Independent Test**: venta multirrenglón, consulta, respuesta perdida, competencia por última unidad, fallo intermedio y anulación repetida.

**Acceptance Scenarios**:

1. **Given** productos activos y saldo suficiente, **When** confirmo, **Then** quedan venta, líneas y salidas exactas con total calculado y responsable; puedo consultar su detalle.
2. **Given** ventas simultáneas por últimas unidades, **When** se procesan, **Then** solo se confirma la cantidad disponible y los demás reciben error recuperable sin stock negativo.
3. **Given** respuesta perdida tras confirmar, **When** repito clave/carga, **Then** recupero la misma venta sin otro descuento; otra carga con esa clave genera conflicto.
4. **Given** fallo en una línea/movimiento, **When** finaliza, **Then** no queda escritura parcial y el formulario conserva sus datos.
5. **Given** cambio de precio o desactivación tras preparar carrito, **When** confirmo, **Then** se rechaza para revisión explícita, sin sustituir precio silenciosamente.
6. **Given** venta confirmada y permiso de anulación, **When** indico motivo y confirmo retorno/permanencia física de toda la mercancía, **Then** queda anulada una vez y se restituye exactamente el stock original.
7. **Given** anulaciones simultáneas/repetidas, **When** se procesan, **Then** solo hay una reposición. No se permite edición, eliminación ni reapertura de ventas.

### User Story 4 - Consultar métricas reales (Priority: P2)

Como responsable autorizado necesito ver indicadores y existencias bajas para conocer la operación.

**Why this priority**: usa operaciones persistidas de historias anteriores.
**Independent Test**: más de una página de ventas, dos sedes, fechas limítrofes y anulaciones, contrastadas con todo el conjunto.

**Acceptance Scenarios**:

1. **Given** ventas en distintos días/sedes, **When** filtro, **Then** los indicadores incluyen todos los registros autorizados, no solo una página.
2. **Given** venta anulada, **When** consulto su período, **Then** se excluye de importe, número, unidades y clasificación, aunque se anuló posteriormente.
3. **Given** ninguna venta, **When** abro panel, **Then** veo ceros y vacíos explicativos, sin datos inventados ni división por cero.
4. **Given** umbrales configurados, **When** consulto stock bajo, **Then** veo saldos actuales de productos activos en sedes autorizadas menores o iguales al umbral; se distingue del intervalo de ventas.

### Edge Cases

- Renovación normal de sesión conserva borrador y clave; expiración definitiva vuelve al acceso sin almacenar datos sensibles en el navegador.
- Red caída, error de servidor, permisos revocados o lista vacía tienen estados y acciones distinguibles. Nunca anunciar éxito anticipado.
- Fechas imposibles/futuras para entradas, rango invertido, cantidad no positiva, costos/precios negativos o fraccionarios, SKU vacío/duplicado y líneas repetidas se rechazan.
- Catálogo/umbral modificado concurrentemente exige revisar versión actual; no sobrescribir silenciosamente.
- Producto desactivado después de vender puede restituirse al anular; no admite nuevas ventas.
- Fallo al final de una operación revierte cabecera, líneas, saldo, movimientos e idempotencia.
- Cambiar sede con carrito pendiente exige descarte explícito; no trasladar ventas entre sedes.
- Anulaciones excluyen retrospectivamente la venta: métricas representan estado actual, no cierre contable histórico.
- Entrada fechada antes del registro cambia saldo al confirmarse; no recalcula inventario histórico retroactivo.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Selector Clínica/Petshop manteniendo sesión/organización, flujos clínicos incluida peluquería y administración común; sin renombrar contratos ni mover masivamente módulos.
- **FR-002**: Navegación y operaciones autorizadas por identidad, membresía, organización, acción y sede; Petshop no concede acceso clínico. Mantener excepción de administrador de plataforma.
- **FR-003**: Proteger cambios pendientes al navegar/cambiar organización/cerrar sesión o pestaña. Limpiar estados y descartar respuestas antiguas al cambiar organización; renovación normal no pierde borrador.
- **FR-004**: Producto organizacional: nombre 1–160 caracteres, SKU 1–64 normalizado a mayúsculas y sin espacios extremos, descripción opcional hasta 2000, precio y estado activo/inactivo. SKU único sin distinguir mayúsculas incluso inactivo. No eliminar productos.
- **FR-005**: Catálogo compartido, existencias y umbrales separados por producto/sede; saldo inicial cero sin inventar recepción. Umbral inicial cero, configurable con permiso de ajuste y control de versión.
- **FR-006**: Entrada inmutable de producto activo, cantidad positiva, costo no negativo, fecha efectiva no futura, sede activa y motivo/origen. Autor asignado por servidor. Stock inicial mediante entrada de origen inicial.
- **FR-007**: Todo cambio de stock genera movimiento inmutable con variación, saldo resultante, organización/producto/sede, fecha, origen/referencia, motivo y autor. No CRUD de saldo. Ajustes requieren permiso, cantidad distinta de cero y motivo de 3–500 caracteres.
- **FR-008**: Existencias/entradas/movimientos con búsqueda nombre/SKU, filtros aplicables de sede/producto/origen/fechas, 25 resultados por página por defecto y máximo 100. Historial de inactivos consultable. Bajo = saldo actual menor o igual al umbral.
- **FR-009**: Conservar nombre/SKU histórico en operaciones, costo en entradas y precio en ventas; cambios posteriores no alteran evidencia. Autor/organización controlados por servidor.
- **FR-010**: Carrito de 1–100 productos distintos de una sede, búsqueda, cantidades, disponibilidad, precio, total, quitar línea y confirmar. Sin mascota/tutor, descuentos ni precio manual. Cambio de precio requiere administrar catálogo.
- **FR-011**: Precios, costos y totales en COP enteros exactos. Rechazar decimales; no redondear entradas inválidas. Máximo por precio/costo 999999999999 pesos y por total 9999999999999999 pesos, representables exactamente. Solo ticket promedio redondea al peso más cercano, mitades hacia arriba.
- **FR-012**: Precio final ingresado sin cálculo/desglose de impuestos. No inventar tasas ni reglas contables.
- **FR-013**: Cantidades enteras en entradas/stock/ajustes/ventas; entradas/ventas entre 1 y 1000000000 unidades, ajustes de magnitud 1–1000000000. Saldo entre 0 y 1000000000. Sin ventas a granel.
- **FR-014**: Venta, líneas y movimientos se confirman/revierten juntos. Comprobar producto activo, sede autorizada, precio/versión revisados y disponibilidad al confirmar. Impedir saldo negativo y sobreventa concurrente, incluso sin saldo previo.
- **FR-015**: Altas con clave idempotente: misma clave/operador/organización/operación/carga devuelve resultado original; otra carga genera conflicto. Ventas/entradas/ajustes conservan garantía mientras exista historial. Revalidar permisos antes del replay. Cliente conserva clave/carga de intento incierto hasta recuperar resultado.
- **FR-016**: Venta persiste solo al confirmar; estados confirmada → anulada, sin editar/eliminar/reabrir. Detalle con sede, autor, fecha, líneas históricas, total y anulación si existe.
- **FR-017**: Anulación total con permiso específico por sede, motivo 3–500, versión revisada y confirmación explícita de retorno/permanencia física. Conservar autor/fecha/motivo y generar un compensatorio por línea, aun con producto inactivo. Doble envío, claves distintas o concurrencia no duplican reposición.
- **FR-018**: Permisos separados de inventario, productos/precios, recepción, ajuste/umbrales, vender, consultar ventas, anular y métricas. Catálogo se administra a nivel organización; otras acciones por sede. Búsqueda básica de producto/sedes no concede acceso clínico. No conceder permisos nuevos automáticamente a roles existentes. Vender y ajustar incluyen la lectura mínima de saldos/umbrales en sus propias sedes; no conceden lectura del historial de movimientos ni costos de recepción.
- **FR-019**: Panel: importe confirmado no anulado, número de ventas, unidades, ticket promedio, diez productos más vendidos, productos de stock bajo y diez ventas recientes. Filtros de fechas/sedes y agregación en servidor de todos los registros aplicables.
- **FR-020**: Días completos `America/Bogota`, inicio inclusive/fin del día exclusive; por defecto mes actual hasta hoy. Importe = suma totales vigentes; número = conteo; unidades = suma cantidades; ticket = importe/número o cero, redondeo FR-011. Top por unidades descendentes y producto como desempate estable. Anulaciones excluidas del período original. Stock bajo actual de activos, filtro sede, rotulado sin dependencia de fechas. Importe de ventas no es utilidad.
- **FR-021**: Nuevas relaciones aisladas por organización también en persistencia, sin referencias cruzadas; auditoría, restricciones, inmutabilidad y recuperación conservan trazabilidad. Cambio aditivo; preservar historias cerradas, firmas, archivos privados y contratos históricos.
- **FR-022**: Formularios con etiquetas, foco y teclado, adaptables a móvil; carga/vacío/éxito/error, impedir doble envío en curso. Errores de stock/precio/versión/red conservan datos y ofrecen recuperación. Confirmación visual solo tras respuesta.
- **FR-023**: Catálogo, umbrales y anulación usan versión vigente; rechazar sobrescrituras concurrentes. Replay exitoso de anulación recupera resultado aunque su versión original haya avanzado.

### Key Entities *(include if feature involves data)*

- **Contexto existente**: organización/sede/usuario/membresía/permiso; no duplicar administración.
- **Producto**: identidad, organización, nombre/SKU/descripción/precio/estado/version/autoría; no stock editable.
- **Existencia**: producto+sede, saldo derivado de movimientos y umbral versionado.
- **Entrada**: recepción inmutable, fecha efectiva, costo y snapshot de producto; referencia movimiento inicial/recepción.
- **Movimiento**: variación/saldo posterior/origen/referencia/fecha/motivo/autor; inicial, entrada, ajuste, venta o anulación.
- **Venta/línea**: cabecera de sede, total, estado, fecha y autor; líneas históricas; datos de anulación y compensatorios.
- **Resultado idempotente**: identidad de operación y carga por organización/usuario/clave para recuperación sin repetir efectos.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Completar desde UI producto → entrada → saldo → venta → detalle → anulación; saldo final exacto y registros consultables al reabrir.
- **SC-002**: Repetir operaciones con respuesta perdida no duplica efectos; concurrencia por última unidad nunca supera disponibilidad.
- **SC-003**: Intentos sin membresía/organización/acción/sede y relaciones cruzadas se rechazan sin lectura ni escritura ajena.
- **SC-004**: Fallos intermedios no dejan datos parciales; renombrar/repreciar/desactivar no cambia historia.
- **SC-005**: Indicadores coinciden con conjunto completo de más de 25 ventas, dos sedes, anulaciones, cero ventas y límites de día Bogotá.
- **SC-006**: Cuentas clínica/petshop/mixta solo ven sus áreas/acciones; navegación, peluquería, firmas e historias mantienen protecciones, sin respuestas cruzadas al cambiar organización.

## Assumptions

- **Hechos**: sesión, organización activa, permisos, auditoría y protección de formularios existentes; bases y archivos inspeccionados en `evidence.md`.
- **Decisiones**: umbral por producto/sede con defecto cero; precio de catálogo sin override; concesión explícita de permisos; zona Bogotá; métricas actuales excluyen ventas anuladas retrospectivamente. No representan contabilidad.
- **Hipótesis a verificar**: componentes actuales toleran navegación nueva sin perder borradores; servicios locales disponibles. Su existencia no equivale a prueba aprobada.
- **Negocio resuelto**: respuestas explícitas del usuario en Clarifications; sin decisiones monetarias pendientes.
