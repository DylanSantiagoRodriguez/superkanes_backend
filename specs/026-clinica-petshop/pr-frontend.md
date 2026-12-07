# PR frontend — Separar Clínica y Petshop con mostrador interno

## Problema y resultado

La navegación clínica no ofrecía un espacio para registrar mercancía y ventas. Se añade selector de área conservando sesión, organización y administración común. Clínica, peluquería y firmas mantienen sus flujos. Petshop incluye Panel, Productos, Inventario, Entradas y Ventas, visibles según permisos.

El mostrador permite buscar productos, elegir cantidades, consultar disponibilidad, revisar precios/total COP entero y confirmar sin mascota/tutor. La API valida precio, sede y saldo. Los formularios conservan datos ante errores, bloquean doble envío y recuperan respuestas perdidas con la misma clave/carga, incluso si se deniega temporalmente un reintento. La anulación total explica y exige retorno/permanencia física. El panel consulta agregados reales por fechas Bogotá y sedes; no presenta ingresos como utilidad.

El cambio de organización desmonta estado y descarta respuestas anteriores; una renovación normal conserva el carrito. Se reutilizan AppShell, cliente HTTP y protección de cambios pendientes, sin dependencias nuevas ni reorganización clínica.

## Base, dependencia y rango

- Rama: `026-clinica-petshop`.
- Base exacta: `8139c7cca2b3453273f62a15ed81333c2f180bfd` (main local y origin/main sincronizados en la inspección).
- Revisar `8139c7cca2b3453273f62a15ed81333c2f180bfd..026-clinica-petshop`.
- Depende de backend 026, contrato `/api/v1/petshop`, migración `Petshop1796600000000` y concesión explícita de permisos. Integrar backend/migración antes de frontend.
- El backend tiene divergencia histórica documentada: revisar su [base exacta](pr-backend.md) para no incluir sus commits anteriores dentro de esta entrega.

No se creó PR remoto ni se publicó, desplegó o integró main. Los commits se detallan en [evidence.md](evidence.md).

## Validación y límites

Node24, build/lint y pruebas Chromium; evidencia completa en [evidence.md](evidence.md). Petshop se prueba contra API y PostgreSQL temporales: producto→entrada→venta→anulación, pérdida de respuestas después de commit, stock insuficiente, recuperación denegada sin cambiar clave, métricas reales, renovación, organización con respuesta tardía, permisos y móvil. Regresiones de navegación, clínica/peluquería, archivos y firmas se registran por separado.

Se conserva el aviso previo de Vite sobre tamaño del paquete principal (>500 kB). Borradores y claves de intentos pendientes viven en memoria; no se almacenan datos clínicos/comerciales ni tokens en localStorage. El guard advierte al salir, pero cerrar o recargar pierde ese estado. Checklist de integridad/UX pendiente de revisión humana; no sustituido por pruebas ni convergencia. Sin funcionalidades ecommerce, contables ni devoluciones parciales.

Verificación final: build/lint de ambos aprobados; backend 35 unitarias, 4 e2e, 56 comprobaciones de auth; TypeORM/RLS temporal; suite completa 579 HTTP generales +86 Petshop y flujos Chromium/MinIO de clínica, firmas, peluquería y Petshop. Convergencia final sin brechas de implementación; checklist humano pendiente.

Actualización posterior (2026-12-06): por instrucción del usuario, main local avanzó mediante fast-forward a `839913a`; el incremento ya está integrado localmente. Se conserva el rango original para revisión remota; origin/main no se actualizó. Ver el registro posterior en evidence.md.

Sincronización posterior solicitada (2026-12-06): el usuario pidió publicar los cinco commits pendientes de main. La reconciliación del backend conserva el mismo contrato/código probado; no requiere cambios adicionales de frontend.
