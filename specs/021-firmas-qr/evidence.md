# Evidencia 021 — Firma del tutor por QR

Fecha: 2026-12-06 (America/Bogota).

## Estado inicial y conservación

- Raíz: sin `.git`; backend, frontend y agente son repositorios independientes. No se añadió ningún repositorio hijo a otro.
- Constitución y README de ambos proyectos leídos antes de cambios. Skill `speckit-specify` aplicada, sin hooks configurados; plantilla resuelta desde backend. Especificación/checklist completos antes de código.
- Commits previos: backend `3f77c82`, frontend `3a2b66e`, agente `c8d7898`. Preservan trabajo encontrado, incluidos archivos de configuración de prueba existentes. No se modificó el código de agente después de ese commit.
- Rama nueva `feature/021-firmas-qr` en backend y frontend. No hubo push, publicación, migración de instalaciones existentes ni operaciones en deployed.
- Node del host era 26. Se instaló Node **24.23.0** en `/tmp/superkanes-node24` y todos los comandos npm de implementación/verificación usaron su bin al principio de PATH. No se imprimieron `.env` ni credenciales.

## Hechos y decisiones

- Se reutilizan módulos Nest, controles de acceso/sede, PostgreSQL con RLS, MinIO privado y el cliente HTTP existente.
- Migración `Signatures1796500000000`: tabla de solicitudes con referencias por organización, evidencia inmutable y función de resolución limitada al hash del token. Revalida sesión/permisos actuales; no usa claims de privilegio enviados por el móvil.
- Se firma historia cerrada y consentimiento pendiente. Word contiene firma PNG embebida, identidad, fecha y hash; el consentimiento conserva su archivo original y no se anuncia conversión de PDF.
- Dependencias acotadas: `docx` para Word y `qrcode` para QR local; `sharp` ya existía. Sin proveedor remoto para firmas ni arquitectura adicional.

## Comandos y resultados

Los comandos se ejecutaron desde el proyecto correspondiente, con Node 24 en PATH.

| Comando | Resultado |
|---|---|
| `git status --short --branch` en backend/frontend/agente y comprobación de raíz | Cambios previos identificados y preservados en commits separados. |
| `git diff --check` | Sin errores en el trabajo previo ni en la comprobación final de ambos proyectos. |
| `bash .specify/scripts/bash/resolve-template.sh spec-template` | Plantilla canónica resuelta. |
| Backend `npm run build` | Pasa. |
| Backend `npm run lint` | Pasa, sin avisos al completar las correcciones. |
| Backend `npm test -- --runInBand` | **8 suites, 28 pruebas pasan**. Incluye rechazo de PNG vacío/falso/grande y verificación de PNG incrustado/texto/formato en OOXML. |
| Backend `npm run test:e2e -- --runInBand` | **1 suite, 4 pruebas pasan**. |
| Backend `DB_HOST=127.0.0.1 POSTGRES_PORT=5432 npm run test:auth` | **56 comprobaciones pasan**, incluida revocación, rotación, cookies y permisos, en base temporal local. |
| Frontend `npm run build` | Pasa TypeScript/Vite. Advertencia existente por paquete principal >500 kB: ~815 kB, ~252 kB gzip. |
| Frontend `npm run lint` | Pasa sin avisos tras ajustar el fixture. |
| Frontend `node --test src/features/clinical/*.test.mjs` | **6 pruebas pasan** (contexto y límites del formulario de prueba). |
| `DB_HOST=127.0.0.1 POSTGRES_PORT=5432 S3_ENABLED=true S3_ENDPOINT=http://127.0.0.1:9000 TEST_STORAGE=true TEST_SIGNATURE_BROWSER=true npm run test:crud` | Pasa suite HTTP real: **573 comprobaciones del harness principal**, 47 recursos/44 tipos y suites adicionales de firma, almacenamiento, documentos, usuarios, etc. PostgreSQL temporal eliminado al terminar; MinIO local con fixtures sintéticos. |
| Frontend `npm run dev -- --port 5174 --host 127.0.0.1` | Vite local usado exclusivamente para pruebas; no reemplaza aplicación desplegada. |

### Cobertura específica

Positivos: creación de QR/replay, tutor vigente, historia cerrada, consentimiento aceptado, PNG/Word reales en MinIO, hash y contenido del Word, archivo original, consulta posterior e imagen privada. Negativos: sin JWT/permiso, otra organización y sede, tutor no autorizado, versión desactualizada, PNG vacío, link falso/vencido/cancelado/reemplazado, revocación de sesión y de privilegios, membresía desactivada, intento de mutar evidencia. Fallo simulado de almacenamiento verifica ausencia de aceptación/firma y permite reintento. Dos envíos concurrentes con la misma clave devuelven un único resultado.

Navegador Chromium: componente de escritorio conectado a API real y ruta `/firmar` real, viewport móvil con eventos táctiles, QR local, apertura del documento, rotación sin perder trazos, pérdida deliberada de respuesta después del commit y reintento con la misma clave, confirmación/polling, imagen, descarga Word, recarga sin login y sin desbordamiento horizontal. Se prueba también actualización del visor al cambiar `value` en lectura. El flujo también se verifica con `crypto.randomUUID` ausente para simular un navegador en contexto LAN; se generan claves v4 con `crypto.getRandomValues`. Se inspeccionaron las capturas sintéticas en [móvil](screenshots/mobile-signature.png) y [escritorio](screenshots/desktop-signed.png).

Durante desarrollo se corrigieron fallos detectados por las verificaciones: columna profesional inexistente, forma de retorno de UPDATE de TypeORM, código HTTP de cancelación, tipado/lint, fixtures SQL y expectativas de inmutabilidad de consentimiento. No se ocultaron los fallos ni se marcaron tareas como realizadas por existir mocks.

## Límites

- No se ejecutó la nueva migración en la base de desarrollo habitual ni en entornos remotos. Para habilitar la funcionalidad en una instalación se necesita aplicar la migración y actualizar sus builds mediante el proceso habitual.
- No se probó un teléfono físico ni Safari/iOS. Word se verificó como OOXML real con imagen y contenido, sin prueba manual en Microsoft Word.
- El fixture de escritorio prueba el componente reutilizable; la navegación completa de todas las pantallas de Superkanes no se recorrió. Integraciones en consentimiento/consulta/historia y detalle se revisaron y compilaron.
- La captura es manuscrita como imagen, no certificado criptográfico. El operador verifica identidad; el QR es una capacidad de portador de diez minutos.
- El original PDF del consentimiento se conserva; Word representa plantilla/datos con firma y referencia/hash del original. No importa/edita archivos Word externos ni reproduce cada detalle tipográfico de Tiptap.
- Como en almacenamiento existente, un fallo entre S3 y commit puede dejar objetos sin referencias; no se implementa limpieza automática destructiva.
- Revisión humana posterior y propuestas de [review.md](review.md) siguen pendientes; estas pruebas no las sustituyen.

## Cierre

Implementación commiteada por separado en frontend (`417517d`) y backend (commit de funcionalidad en `feature/021-firmas-qr`, con este registro de cierre). Tareas T001–T006 completadas; bugs/propuestas pendientes continúan explícitos en review.md. Repositorios verificados sin cambios pendientes tras el cierre.

## Integración local en main — 2026-12-06

Por solicitud del usuario, se integró todo el trabajo acumulado de `feature/021-firmas-qr` en `main` en ambos proyectos. Se revisaron previamente estado, ramas y divergencia; no había cambios sin commit ni commits exclusivos de main que resolver.

- Backend: `git switch main` y `git merge --ff-only feature/021-firmas-qr`; avance de `8718c6e` a `ebc491e`, sin conflictos.
- Frontend: mismos comandos; avance de `377a1b8` a `417517d`, sin conflictos.
- Agente: ya estaba en `main`, en `c8d7898`, sin cambios pendientes.
- `git diff --exit-code feature/021-firmas-qr HEAD` confirmó en ambos proyectos que el árbol fusionado era exactamente el ya verificado. No se repitieron suites ni se modificó código; este registro es el único cambio documental posterior al merge.
- Se dejaron los tres repositorios en `main`. No se realizó push, despliegue, ejecución de migraciones ni operación en deployed o en worktrees de release. La migración de firmas sigue pendiente de aplicar en la instalación que se use para pruebas.

## Arranque local solicitado — 2026-12-06

Se actualizaron las imágenes locales desde main mediante `docker compose build backend migrate frontend` y se ejecutó `docker compose up -d --no-build`, reutilizando PostgreSQL y MinIO existentes. El intento inicial de reconstrucción completa se interrumpió para evitar reconstruir almacenamiento innecesariamente. No se eliminaron volúmenes ni se operó deployed.

El servicio separado migrate terminó con código 0; consulta local de `typeorm_migrations` confirmó `Signatures1796500000000`. La aplicación responde en http://127.0.0.1:5173/ y /firmar con HTTP 200; /api/v1/health/ready devuelve status ok y database up. El endpoint público de firma sin token devuelve 410, confirmando disponibilidad de la ruta y rechazo del enlace ausente. El agente existente continúa escuchando en el puerto 8001. Los puertos web/API siguen ligados a loopback; esta URL no es accesible desde un teléfono externo.
