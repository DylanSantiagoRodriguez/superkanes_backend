# Copia de prueba en Azure

Solicitud: desplegar toda la aplicación local con Azure CLI autenticado, incluyendo copia de PostgreSQL, archivos privados de MinIO, frontend, backend y agente con índice/corpus. Entorno independiente de prueba, sin sustituir local ni producción.

Decisión: una VM Linux ARM64 con Docker Compose, compatible con imágenes locales para reducir reconstrucciones. Grupo Azure exclusivo, HTTPS mediante Caddy y nombre DNS de IP pública de Azure. Solo puertos web públicos; SSH restringido al origen del operador. PostgreSQL, MinIO y API no públicos. No ejecutar semillas ni migraciones sobre la copia: restaurar esquema y datos del respaldo local. Mantener roles/RLS y permisos. Credenciales de infraestructura y JWT nuevas; conservar cuentas de aplicación de la copia. Secretos en archivos privados fuera de Git e imágenes, enviados por SSH.

Aceptación: servicios sanos, frontend y API HTTPS disponibles, autenticación contra copia, archivos privados accesibles solo autenticado, agente con recuperación y rechazo fuera de alcance. Comparar conteos y contenido del respaldo. Documentar recursos, URL, limitaciones y comandos para detener/eliminar únicamente este entorno. No afirmar alta disponibilidad ni preparación para producción.
