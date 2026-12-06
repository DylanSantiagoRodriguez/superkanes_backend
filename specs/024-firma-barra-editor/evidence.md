# Evidencia — 2026-12-06

Constitución leída y estados Git limpios antes del cambio. Ramas fix/024-firma-barra-editor. Sin API, dependencias ni migraciones nuevas.

Node 24.23.0: frontend npm run build y npm run lint correctos; persiste aviso previo de tamaño del bundle. git diff --check correcto. node test/draft-signature-browser.cjs pasó con acción localizada dentro de header: edición y creación de borrador, selección directa de tutor, generación QR, conservación de texto, reapertura y ocultación al modificar. Simula crypto.randomUUID ausente (HTTP LAN); usa generador existente getRandomValues. Cabecera comprobada dentro del viewport 390×844. node test/navigation-browser.cjs pasó como regresión del detalle y navegación. API sintética para UI; contrato backend sin cambios (integración real registrada en 023).

Botón Cargar firma sustituye acción inferior, conserva submit nativo y validación del formulario. Panel reutilizable aparece debajo de cabecera tras confirmación de guardado, inicialmente expandido. Vista de lectura y demo temporal no incluyen acción. Archivo README actualizado.

Integrado en main: frontend 2825825 y backend 911aba6. Se reconstruyó únicamente frontend y recreó con compose.yaml + override LAN existente, sin tocar deployed ni servicios de datos. Health por http://192.168.1.7:5173: ok/database up; puertos localhost y LAN conservados. Test de firma repetido sobre bundle Docker en dirección LAN: PASS. Sin prueba en teléfono físico.
