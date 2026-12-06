# 024 — Firma en cabecera del documento

Solicitud: colocar Cargar firma en la barra superior del editor de historia clínica al crearla.
Hecho: acción Guardar borrador y firmar y panel están al final del formulario.
Decisión: reutilizar el mismo guardado con validación, permisos, If-Match e idempotencia desde un botón Cargar firma en cabecera, junto al estado Edición. Mostrar panel QR inmediatamente debajo de cabecera después de guardar; no cerrar historia ni duplicar botón al final. Mantener editor de documento reutilizable mediante slots de contenido/acciones, sin introducir API dentro del editor. No mostrar acción en lectura ni demo temporal. Mantener cambios pendientes sin firma vigente, estados ocupados y captura por versión. Usar generador de UUID existente compatible con HTTP LAN también en guardado previo, pues randomUUID nativo no está disponible allí.
Aceptación: botón en header visible escritorio/móvil; clic guarda/crea una sola vez y muestra tutor/QR sin cierre, contenido conservado. Validación HTML continúa activa. Sin cambios backend ni migraciones. Pruebas de navegador existentes adaptadas, build/lint frontend. Conservar acceso LAN y deployed intacto.
