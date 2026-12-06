# Evidencia — 4 de diciembre de 2026, America/Bogota

## Resultado

Desplegado en `https://superkanes-test-20261204.northcentralus.cloudapp.azure.com` con Azure CLI autenticado en Azure for Students. Grupo nuevo `rg-superkanes-test-20261204`, VM `superkanes-test`, North Central US, `Standard_B2ps_v2` ARM64, Ubuntu 24.04 y disco Standard SSD 64 GiB. IP estática pública `172.214.234.18`. No se modificaron recursos previos de modelos Azure. Se registraron proveedores Compute/Network/Storage necesarios.

## Copia y aislamiento

- Backend, frontend y agente reconstruidos con Docker desde código actual; tags `azure-test-20261204`. Node 24 para frontend/backend. MinIO y cliente reutilizan imágenes locales fijadas.
- Pausa breve de API/MinIO locales durante `pg_dump -Fc` y archivo de volumen; servicios locales reiniciados inmediatamente en bloque finally. PostgreSQL permaneció activo.
- Respaldo DB 681238 bytes y MinIO 100595 bytes. Corpus completo 34 MiB comprimido e índice incluido en imagen. No se copiaron credenciales de Git, Azure CLI ni entornos virtuales al servidor.
- PostgreSQL restaurado con `pg_restore --exit-on-error`; sin migraciones ni semillas. Comparación de 60 tablas / 4539 filas: conteos y digest de filas ordenadas idénticos antes de pruebas de login (las pruebas posteriores añaden sesiones/auditoría).
- Nuevas credenciales de infraestructura y JWT. La primera puesta en marcha detectó formato JWT incorrecto; se sustituyó por 64 bytes aleatorios base64 y se recreó backend. No se imprimieron secretos.
- Datos en volúmenes persistentes. Roles de propietario/aplicación separados, RLS conservado. API/PostgreSQL/MinIO/agente sin puertos públicos propios. HTTPS mediante Caddy/Let's Encrypt. SSH limitado al origen del operador. `.env` remoto 600 y directorio 700.

## Comprobaciones

- `docker build` backend/frontend/agente: éxito. `docker compose ... config -q`: válido. `python -m pytest tests/clinical -q`: 40 pasan.
- `docker compose ps`: backend, PostgreSQL, MinIO y agente healthy; frontend/Caddy activos; minio-init finalizado con código 0.
- GET HTTPS `/`: frontend HTML 200; `/api/v1/health/ready`: database up.
- `/clinical-agent/readyz`: 50 artículos, 2363 fragmentos, corpus `a7bd4e6b65f7c040`.
- Login web del usuario local solicitado: 200; cookie Secure/HttpOnly; `/auth/me` y renovación de sesión web exitosos.
- Listados autenticados: 4 mascotas, 4 atenciones y 3 archivos. Primera comprobación usó por error recurso `paciente` (404); ruta correcta `mascota` verificada.
- Los 3 archivos se descargaron mediante API autorizada, con tamaño y SHA256 iguales a metadatos originales. Acceso anónimo a cada contenido: 401.
- Consulta sintética con borrador: «Los síntomas escritos son vómitos y estornudos frecuentes.» Cabeceras de costo y latencia presentes; `/metrics` autorizado 200, anónimo 401.
- «2+2»: aviso exclusivo de alcance veterinario, sin respuesta aritmética.
- Recuperación bibliográfica real con caso sintético: HTTP 200, 4 casos cercanos y 3 fuentes citadas.

## Operación y límites

Ver `deploy/azure-test/README.md` para acceso, suspensión y eliminación exclusiva de este entorno. Clave SSH fuera de Git, guardada en `~/.local/share/superkanes/azure-test-20261204/` (directorio 700, clave 600). Se conserva el respaldo inicial en `/opt/superkanes` fuera del directorio web.

Es una instantánea independiente de los datos guardados, sin sincronización local ni alta disponibilidad. No se ejecutaron suites de escritura de BD sobre Azure ni verificación visual de navegador. Las lecturas HTTP/autenticación/modelo reales no certifican seguridad clínica universal. La VM permanece encendida y consume crédito; desasignar detiene cómputo, pero disco/IP pueden seguir cobrando.
