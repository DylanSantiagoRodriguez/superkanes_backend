# Evidencia — 2026-12-06

Constitución leída antes de cambios. Repositorios limpios al iniciar, ramas fix/023-firma-borrador; no operaciones sobre deployed. No nuevas dependencias.

Node 24.23.0 (/tmp/superkanes-node24/node_modules/node/bin). Build y lint de backend/frontend correctos; frontend conserva aviso previo de bundle >500kB. git diff --check correcto. Fallos iniciales de ejecución desde raíz sin package.json y formato Prettier corregidos; lint final sin errores. Prueba inicial de editor detectó comparación inconsistente entre JSON indentado y compacto: normalización corregida, prueba final pasa.

- TEST_STORAGE=true npm run test:crud: 574 checks HTTP y suites de dominio, base temporal eliminada. Firma borrador real con PNG, versión vigente, bloqueo duplicado, cambio de documento, QR obsoleto 412 en lectura/envío, nueva firma, Word histórico accesible. Se mantienen tests de RLS/sede/sesión revocada/tutor, concurrencia e inmutabilidad.
- TEST_STORAGE=true TEST_SIGNATURE_BROWSER=true npm run test:crud: 575 checks y regresión escritorio/móvil Chromium con API/PostgreSQL/MinIO locales, tacto, rotación, pérdida de respuesta, reintento, polling, Word. Capturas sintéticas en screenshots/. No teléfono físico ni Microsoft Word manual.
- Frontend node test/draft-signature-browser.cjs: API sintética; editar documento sobre modal detalle con entrada real de texto, guardar/crear borrador y generar QR sin cierre, cambios pendientes ocultan firma. node test/navigation-browser.cjs: modal móvil/desktop, refresh detalle/sección, cierre y organización conservados.

La migración nueva cambia únicamente unicidad de firma de historia a revisión+versión, conserva consentimiento y evidencia. Cerrar también cambia versión y requiere otra firma (UI lo informa). Firmas anteriores descargables, nunca transferidas al nuevo contenido. Historias cerradas no se vuelven editables. El cierre inválido de atención muestra guía específica y permite corregir estado sin bloquear todo el formulario.
