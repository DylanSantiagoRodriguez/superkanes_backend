# Evidencia — 2026-12-06

Constitución leída antes de modificar código; versión 2.8 documenta ampliación autorizada de captura efímera. Ramas fix/025-firma-sin-registro, estados iniciales limpios. Sin nuevas dependencias ni migraciones. No operaciones en deployed.

Implementación: captura de snapshot/PNG en memoria limitada (TTL 10 minutos, cinco por operador, cien globales, limpieza y destrucción al reiniciar). Token derivado con HMAC y solo hash en registro temporal. Snapshot normalizado/canónico, permiso/sede/autor/tutor/sesión revalidados, cancelación, PNG limitado y envíos idempotentes. Registro creado/actualizado solo al Guardar; asociación privada posterior con If-Match comprueba contenido y destino único, reutilizando evidencia/Word existente. Si falla asociación, UI identifica registro guardado y reintenta únicamente firma. Captura no es evidencia permanente hasta completar guardado/asociación.

Node 24.23.0. Build/lint backend y frontend correctos (frontend mantiene aviso previo de bundle >500 kB). git diff --check correcto. Errores iniciales de tipado/formato del código nuevo corregidos antes de validación final.

- TEST_STORAGE=true TEST_CAPTURE_BROWSER=true npm run test:crud: 576 comprobaciones HTTP y suites de dominio en PostgreSQL efímero/MinIO local. Prueba consulta conteos de atención/revisión/archivo antes y después de QR/carga PNG (sin cambios). Cubre reintento de creación de captura, límite de propiedad por organización, sesión revocada, tutor revocado, PNG vacío, carga concurrente/idempotente, cancelación, vencimiento, cambio de documento rechazado, asociación única y Word con imagen/texto. Base temporal eliminada.
- Captura móvil real Chromium contra API temporal: dibujo, confirmación, Subir firma, mensaje temporal y conteos BD sin cambios. No se probó teléfono físico.
- Frontend node test/draft-signature-browser.cjs: API sintética; Editar desde registro atención abre documento y permite escribir; clic Cargar firma/captura no hacen POST atención ni PATCH revisión. Guardar final escribe una vez; fallo de asociación y reintento no duplican. Reapertura editable, cambios posteriores invalidan captura y nueva historia crea solo al guardar.
- node test/navigation-browser.cjs: regresión de modal móvil/escritorio, navegación y organización tras refrescar.

Límites explícitos: almacenamiento efímero de una sola instancia; no soporte de captura a través de réplicas ni persistencia tras reinicio. Guardado y asociación son dos pasos, con recuperación visible en UI. Historias cerradas siguen requiriendo corrección. No prueba manual de Microsoft Word ni cambios en contratos de consentimiento.

## Integración local

Fast-forward en main: backend e3c5609, frontend 8139c7c. Reconstrucción backend/frontend con compose.yaml + override LAN, recreación --no-deps --no-build de esos dos servicios; sin migraciones ni cambios en BD/MinIO/deployed. Health LAN devuelve ok/database up, captura pública sin token 410 esperado. Puertos 127.0.0.1:5173 y 192.168.1.7:5173 conservados. Test de creación/edición/captura repetido sobre bundle Docker en LAN con API sintética: PASS. No push remoto.
