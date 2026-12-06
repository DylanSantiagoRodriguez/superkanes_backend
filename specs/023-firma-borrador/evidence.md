# Evidencia — 2026-12-06

Constitución leída antes de cambios. Repositorios limpios al iniciar, ramas fix/023-firma-borrador; no operaciones sobre deployed. No nuevas dependencias.

Node 24.23.0 (/tmp/superkanes-node24/node_modules/node/bin). Build y lint de backend/frontend correctos; frontend conserva aviso previo de bundle >500kB. git diff --check correcto. Fallos iniciales de ejecución desde raíz sin package.json y formato Prettier corregidos; lint final sin errores. Prueba inicial de editor detectó comparación inconsistente entre JSON indentado y compacto: normalización corregida, prueba final pasa.

- TEST_STORAGE=true npm run test:crud: 574 checks HTTP y suites de dominio, base temporal eliminada. Firma borrador real con PNG, versión vigente, bloqueo duplicado, cambio de documento, QR obsoleto 412 en lectura/envío, nueva firma, Word histórico accesible. Se mantienen tests de RLS/sede/sesión revocada/tutor, concurrencia e inmutabilidad.
- TEST_STORAGE=true TEST_SIGNATURE_BROWSER=true npm run test:crud: 575 checks y regresión escritorio/móvil Chromium con API/PostgreSQL/MinIO locales, tacto, rotación, pérdida de respuesta, reintento, polling, Word. Capturas sintéticas en screenshots/. No teléfono físico ni Microsoft Word manual.
- Frontend node test/draft-signature-browser.cjs: API sintética; editar documento sobre modal detalle con entrada real de texto, guardar/crear borrador y generar QR sin cierre, cambios pendientes ocultan firma. node test/navigation-browser.cjs: modal móvil/desktop, refresh detalle/sección, cierre y organización conservados.

La migración nueva cambia únicamente unicidad de firma de historia a revisión+versión, conserva consentimiento y evidencia. Cerrar también cambia versión y requiere otra firma (UI lo informa). Firmas anteriores descargables, nunca transferidas al nuevo contenido. Historias cerradas no se vuelven editables. El cierre inválido de atención muestra guía específica y permite corregir estado sin bloquear todo el formulario.

## Integración y arranque local

Integrado por fast-forward en main de ambos repositorios, con corrección adicional 659fb70 en frontend para refrescar detalle al salir tras guardar para firmar. Build/lint y test de edición repetidos después de esa corrección: PASS, incluida reapertura del documento actualizado. Backend 33b55db.

`docker compose build backend migrate frontend` y `docker compose up -d --no-build` actualizaron servicios locales conservando volúmenes PostgreSQL/MinIO. Frontend se reconstruyó nuevamente tras el último ajuste. migrate exit=0; consulta local confirmó DraftSignatures1796501000000. /api/v1/health/ready responde status ok/database up. `TEST_FRONTEND_URL=http://127.0.0.1:5173 node test/draft-signature-browser.cjs` pasó sobre el bundle servido por Docker con API sintética. No se tocó deployed ni se hizo push remoto.

## Prueba LAN solicitada

Se añadió override local temporal `/tmp/superkanes-lan.compose.yaml`: frontend expuesto también en 192.168.1.7:5173 y origen HTTP exacto añadido a CORS_ORIGINS. `docker compose -f compose.yaml -f /tmp/superkanes-lan.compose.yaml up -d --no-deps --no-build backend frontend`. Se conserva localhost; BD, MinIO y API directa mantienen bindings previos. No router/túnel/deployed. GET LAN / y /firmar: 200; health ready: ok/database up; auth refresh con origen LAN y CSRF pero sin cookie: 401 esperado (origen admitido). Verificación desde el Mac, pendiente prueba física desde celular en misma Wi-Fi. El override depende de la IP actual y se debe incluir al recrear esos servicios; compose base solo conserva localhost.
