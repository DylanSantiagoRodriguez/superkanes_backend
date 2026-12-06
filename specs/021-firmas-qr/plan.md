# Plan 021

Hechos: Nest/TypeORM/RLS, archivos privados MinIO, React, editor Tiptap, PDF existente; Node 24. No Word ni QR existentes.

Decisiones: módulo signatures; tabla con RLS, FKs por organización, estado monotónico e inmutabilidad tras firma; token HMAC de UUID aleatorio, solo hash persistido. Función SECURITY DEFINER de resolución acotada devuelve únicamente identificadores para revalidar sesión del operador y ejecutar ResourceAccessService. Sin privilegios de administración delegados del cliente. TTL 10 minutos. Todos los accesos restantes se realizan con contexto de organización y permisos/sede existentes.

Endpoints privados /signatures/:kind/:id para listar, tutores elegibles y crear; /signatures/sessions/:id/cancel y /:file para contenido. Públicos /signatures/public/view, /document, /submit con token solo en cabecera, nunca query/path. Fragmento en enlace móvil, Cache-Control no-store, límites de solicitud. Creación requiere Idempotency-Key/If-Match; envío token + Idempotency-Key, replay exacto, bloqueo de fila. Idempotencia de creación ligada a operador/org/clave.

Permisos: read del destino y padres; update del destino para solicitar (sin modificar historia cerrada); archivo.create/read; firma_consentimiento.create en consentimiento con alcance heredado. Móvil vuelve a resolver sesión, organización y grants actuales. Tutor vigente autorizado, comprobado con zona de sede y bloqueo del vínculo.

Dependencias necesarias: docx backend (Word con imagen), qrcode frontend (QR local, sin enviar URL a terceros). Imagen normalizada mediante sharp existente. Word incluye formato básico Tiptap, identidad y hash; consentimiento incluye texto de plantilla y referencia a original.

Migración aditiva sin ejecutar en instalaciones existentes. Recuperación: conservar evidencia; migración correctiva o restaurar BD y MinIO coherentes, sin down destructivo.

Pruebas: suite unitaria imágenes/Word; integración sobre BD temporal y MinIO local para aislamiento, permisos, versiones, replay y estados; navegador con fixtures para canvas y flujo. Auditoría final bugs/UX con referencias.

Fuentes técnicas: https://docx.js.org/api/classes/index.ImageRun.html ; https://docx.js.org/api/classes/index.Packer.html ; https://github.com/soldair/node-qrcode

Compatibilidad móvil local: generación de claves UUID v4 con getRandomValues si randomUUID no está disponible; prueba de navegador simula su ausencia. Referencias: https://developer.mozilla.org/en-US/docs/Web/API/Crypto/randomUUID y https://developer.mozilla.org/en-US/docs/Web/API/Crypto/getRandomValues .
