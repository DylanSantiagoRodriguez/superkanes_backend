# Evidencia — 026 Clínica y Petshop

Fecha de trabajo: 2026-12-06, America/Bogota. Solo desarrollo y commits locales. Este documento distingue verificación ejecutada de trabajo pendiente.

## Bases y preservación

| Repositorio | Rama inicial | SHA inicial | Cambios pendientes | Upstream tras fetch | Divergencia local/remota |
|---|---|---|---|---|---|
| backend | main | 8b9a2a5e2e69038de5cc0b87ff10bc253412b563 | ninguno | origin/main, 3b8014a8d2e15e45b0fab67fcb170ad5d6de06ba | 26 / 8 |
| frontend | main | 8139c7cca2b3453273f62a15ed81333c2f180bfd | ninguno | origin/main, mismo SHA | 0 / 0 |
| raíz | no existe Git | — | no aplica | — | — |

`git status --short --branch`, `git rev-parse HEAD`, `git branch -vv`, `git remote -v`, `git fetch origin`, `git rev-list --left-right --count HEAD...origin/main` y `git log --left-right --cherry-mark --oneline HEAD...origin/main` ejecutados por repositorio. Fetch actualiza referencias sin integrar. Merge-base backend: `6919847da02fd5ec555cc09008b41eacff8b8ac6`. Los 26 commits locales contienen funcionalidades clínicas, firmas y SDD que hay que conservar; ocho remotos incluyen merges/documentación y hay parches equivalentes en ambos lados. No se presupone sincronización ni se resuelve divergencia automáticamente.

Decisión: ramas `026-clinica-petshop` creadas desde ambos HEAD locales limpios. Sin necesidad de worktrees ni trasladar trabajo previo. La revisión backend debe comparar desde el SHA inicial, no abrir un PR directo contra origin/main divergente. Futuro integrador debe establecer una base revisada con los incrementos anteriores; frontend depende del contrato nuevo del backend. Nunca añadir repositorios hijos a raíz. Sin pull, merge, rebase, reset, force-push, despliegue ni publicación.

## Inspección y hechos

Leídos AGENTS raíz/backend (no hay otros aplicables), constitución canónica, README de ambos y las nueve skills oficiales solicitadas. No existe `.specify/extensions.yml`: no hay hooks registrados para las fases.

- `src/auth/auth.guard.ts` y `token.service.ts`: JWT y sesión verificada; acceso en memoria y refresh HttpOnly en frontend.
- `src/resources/resource-access.service.ts`: identidad/membresía, organización activa, scopes de sede y EntityManager de una única transacción con set_config local.
- `src/resources/resource-registry.ts`: permisos y catálogo clínico existentes; no incorporar stock ni ventas al CRUD genérico.
- `src/resources/resource-persistence.service.ts` / `resource-validation.ts`: Idempotency-Key, hash, bloqueo y If-Match. Catálogo global de permisos y roles reutilizables.
- `src/database/migrations/*`: migraciones explícitas, RLS organizacional, claves compuestas, auditoría y rol limitado `superkanes_app`.
- `src/features/workspace/Workspace.tsx`, `shared/layout/AppShell.tsx`, `shared/api/http.ts`: UI compartida, remontaje por organización, evento cancelable `superkanes:before-navigation`, transporte/errores compartidos.
- `test/crud.integration.cjs` y pruebas de navegador frontend: HTTP/JWT/PostgreSQL reales con base temporal, fixtures sintéticos y limpieza; almacenamiento opcional local.

## Decisiones, hipótesis y validaciones documentales

- Node predeterminado del host era 26.11.1; se usará el binario disponible `~/.npm/_npx/387698761821791d/node_modules/node/bin/node`, verificado `v24.23.0`, anteponiéndolo al PATH de todos los comandos Node/npm.
- Constitución 2.8.0 → 2.9.0, ampliación MINOR autorizada de dominio/integridad; preserva 001–025. Resolvedor oficial ejecutado, diff revisado y `git diff --check` aprobado. Informe temporal retirado antes del commit `46f009c`.
- Specify: resolvedor oficial de spec, feature_directory persistido localmente, alcance único 026. Clarify: script paths-only correcto. Tres preguntas agrupadas según encargo, todas respondidas; sin preguntas monetarias pendientes. Checklist incorporado 16/16 tras revalidación.
- Hechos, decisiones y supuestos están separados en spec. Disponibilidad de servicios y regresión de UI todavía son hipótesis hasta ejecutar pruebas.

## Registro de ejecución

Se añadirán comandos, resultados, fallos corregidos y límites conforme se ejecuten. Ninguna prueba de aplicación se considera aprobada por esta inspección documental.

Plan/checklist/tasks: scripts oficiales setup-plan, check-prerequisites --template checklist-template y setup-tasks correctos. Investigación acotada con tres agentes según skill plan, sin cambios de aplicación. Generados contratos/modelo/research/quickstart y 34 tareas; formato validado. Analyze ejecutado en lectura: 23 FR + 6 SC, cobertura 29/29, 34 tareas, cero ambigüedades/duplicaciones/hallazgos críticos o tareas sin requisito. No remediaciones pendientes.

Gate implement: requirements.md 16/16; integrity-ux.md 0/16 (revisor). Usuario autorizó expresamente continuar dejando el checklist personalizado pendiente para revisión humana. No se cambian sus marcas ni se interpreta como revisión aprobada. Esta autorización persiste en pases posteriores.

### Fundamentos y contexto

- `npm test -- --runInBand petshop-money.spec.ts`: rojo inicial por módulo ausente (TDD); después 7/7 aprobadas, incluido total mayor a MAX_SAFE_INTEGER y promedio half-up.
- `npm run build` y `npm run lint`: aprobados con Node 24.23.0.
- `DB_HOST=127.0.0.1 POSTGRES_PORT=5432 S3_ENABLED=true S3_ENDPOINT=http://127.0.0.1:9000 npm run test:crud`: primer intento detectó CASE sin paréntesis en función de migración; corregido antes de aplicar en ningún entorno compartido. Diagnóstico en otra BD temporal eliminada. Segundo intento aprobado: 547 comprobaciones HTTP clínicas/administrativas más 3 HTTP Petshop/contexto, con migración completa en base efímera. 47 recursos y 44 altas genéricas intactos. Esto aún no prueba operaciones comerciales ni navegador.
- Ignore files existentes protegen dependencias, dist, .env/secretos y resultados. No publicación npm ni nueva infraestructura.

### Navegación, catálogo e inventario

- Frontend `d47a7e7`: selector de área y administración común; build/lint y `TEST_FRONTEND_URL=http://127.0.0.1:5174 node test/navigation-browser.cjs` aprobados (área, modal escritorio/móvil, refresh, Escape y organizaciones).
- Pruebas nuevas antes de implementar catálogo/entradas: rojo esperado POST productos 404. Tras implementación: 29 HTTP Petshop aprobadas, luego ampliadas a 36 con usuario solo Petshop, sede ajena, revocación antes de replay, RLS real y FK cruzada. 547 comprobaciones HTTP existentes siguen aprobadas.
- `DB_HOST=127.0.0.1 POSTGRES_PORT=5432 S3_ENABLED=true S3_ENDPOINT=http://127.0.0.1:9000 TEST_PETSHOP_BROWSER=true TEST_FRONTEND_URL=http://127.0.0.1:5174 node test/crud.integration.cjs`: aprobado. Chromium crea producto/entrada real, simula pérdida de respuesta después del commit, recupera sin doble stock, consulta movimientos, verifica guard y ancho móvil. Fallo previo del selector exacto resuelto con nombres accesibles explícitos en selects. Capturas locales ignoradas en test-results; inspección visual escritorio/móvil y ajuste de espaciado/tablas.
- Se precisó FR-018 antes de código: ajuste incluye lectura mínima de saldo/umbral en sus propias sedes, como vender; no incluye historial/costos ni acceso clínico.
- Build/lint ambos aprobados. Se corrigieron un import no usado introducido al añadir NotEquals y una advertencia de estado síncrono en efecto del hook de lecturas. Unit money 7/7 aprobadas. Vite conserva advertencia de bundle principal >500 kB, ya presente en baseline; no oculta errores de build.

### Venta y anulación

- Pruebas escritas antes del servicio: POST ventas 404 esperado. Tras implementar se detectó que TypeORM devuelve UPDATE RETURNING como `[filas,conteo]`; normalizado mediante CTE SELECT en producto, umbral y anulación. Se añadieron aserciones de payload, no solo status.
- `npm run build`, `npm run lint` ambos: aprobados. HTTP/PG temporal: 71 comprobaciones Petshop más 547 existentes; venta/líneas/stock, payload distinto, replay de clave de hace dos días, misma clave concurrente, últimas unidades con claves distintas, snapshots tras cambio/desactivación, anulaciones repetidas/concurrentes (misma y distinta clave), permiso específico, 428, y rollback después de actualizar saldo mediante trigger de fallo solo en BD temporal. Trigger eliminado en finally; BD eliminada.
- Chromium con TEST_PETSHOP_BROWSER=true: producto→entrada→venta→anulación real, tres pérdidas de respuesta posteriores a commit y replay sin doble efecto; error de stock conserva carrito, renovación real a otro token conserva cantidades, cuenta solo Petshop sin navegación clínica, guard y móvil. Capturas locales ignoradas. Ninguna prueba usa datos de clientes.

### Panel y recuperación completa desde navegador

- Métricas SQL en una sola instantánea: 30 ventas de un día, otra sede, anulación posterior, límites 04:59:59Z/05:00:00Z (Bogotá), promedio 1.5→2 y cero ventas. Verificado que limit=1 no limita agregados. Importe 128, 30 ventas/unidades; sede A: 29. Totales y precios en JSON anidado convertidos explícitamente a strings; prueba 9999999999990000 exacto en importe y venta reciente. Stock bajo actual independiente de fechas.
- Build/lint ambos aprobados con Node24. `DB_HOST=127.0.0.1 POSTGRES_PORT=5432 S3_ENABLED=true S3_ENDPOINT=http://127.0.0.1:9000 node test/crud.integration.cjs`: 86 HTTP Petshop +547 existentes aprobadas.
- Mismo comando con `TEST_PETSHOP_BROWSER=true TEST_FRONTEND_URL=http://127.0.0.1:5174`: aprobado. Panel real muestra 128/30 y 29 al filtrar sede. Respuesta de productos A retenida hasta cambiar a B: no restaura datos ni búsqueda anterior. Tras perder respuesta de venta, un 403 sintético de recuperación mantiene bloqueo y clave; los tres intentos usan una sola clave y un solo efecto real. Revocación real de permisos ya cubierta en HTTP.
- Primer pase del nuevo navegador cumplió aserciones pero falló al cerrar página con petición del panel aún activa. Corregido teardown esperando métricas/rutas; se identificó y eliminó exclusivamente su BD efímera por UUID organizacional sintético. Segundo pase terminó correctamente y limpió su BD. No se oculta como aprobación el intento interrumpido.
- Inspección visual de captura real del panel escritorio y móvil de inventario; sin desbordamiento del body. Capturas en test-results ignorado. Checklist humano sigue pendiente.
- `npm test -- --runInBand`: 9 suites/35 tests aprobados. `npm run test:e2e -- --runInBand`: 1 suite/4 tests aprobados. Auth y regresión amplia storage/navegador siguen pendientes en este punto.

### Verificación integral y remediación T035

Todos los comandos Node/npm usaron PATH de Node 24.23.0 documentado arriba.

| Comando / escenario | Resultado final |
|---|---|
| Backend `npm run build`, `npm run lint` | Aprobados |
| Frontend `npm run build`, `npm run lint` | Aprobados; aviso previo de bundle >500 kB, paquete principal ~865 kB |
| `npm test -- --runInBand` | 9 suites, 35 tests aprobados |
| `npm run test:e2e -- --runInBand` | 1 suite, 4 tests aprobados |
| `DB_HOST=127.0.0.1 POSTGRES_PORT=5432 npm run test:auth` | 56 comprobaciones; BD efímera eliminada |
| `test/typeorm.integration.cjs` dentro de BD recién creada/migrada temporal | Readiness, COMMIT/ROLLBACK sin fuga, RLS lectura/escritura aprobados; rechazo RLS esperado; rollback y eliminación final |
| CRUD con todos los flags de quickstart | 579 comprobaciones HTTP generales y 86 HTTP Petshop aprobadas, más aserciones SQL/concurrencia y navegadores; BD eliminada |
| Frontend `TEST_FRONTEND_URL=http://127.0.0.1:5174 node test/navigation-browser.cjs` | Aprobado: áreas, modal, refresh, Escape, organización y móvil |
| Mismo prefijo + `node test/theme-browser.cjs` | Aprobado: temas, estado conservado, móvil y 22 pares de contraste >=4.5 |
| Mismo prefijo + `node test/draft-signature-browser.cjs` | Aprobado: captura sin escribir, asociación recuperable, edición e invalidación |

La ejecución integral final fue `DB_HOST=127.0.0.1 POSTGRES_PORT=5432 S3_ENABLED=true S3_ENDPOINT=http://127.0.0.1:9000 TEST_STORAGE=true TEST_PETSHOP_BROWSER=true TEST_BROWSER=true TEST_RELATION_BROWSER=true TEST_SIGNATURE_BROWSER=true TEST_CAPTURE_BROWSER=true TEST_FRONTEND_URL=http://127.0.0.1:5174 node test/crud.integration.cjs`, inmediatamente después del build ejecutado por test:auth/test:crud. Es el mismo harness compilado de `npm run test:crud`; no se omite ningún flag por un fallo. Verifica MinIO real privado, fotos, documento extenso y archivo/descarga, consulta SOAP, cierre/corrección, agenda/calendario, perfiles/pesos, búsqueda/altas relacionadas, QR/PNG/Word, captura previa, sedes/roles/usuarios y reservas de baño/peluquería, además de Petshop completo.

La primera ejecución amplia falló porque la prueba de mascota escogía la primera organización alfabética (Clínica creada por API), no Prueba A. Las pruebas clínicas ahora seleccionan explícitamente su fixture; son cambios solo en tests. El retorno desde otra sección restaura el paciente anterior de forma asíncrona: la prueba de archivo debe esperar y pulsar Volver a pacientes antes de buscar una fila. Un intento de comprobar count() antes de restaurarse aún fallaba; reemplazado por espera/click del control. Los intentos fallidos constan como tales; la última ejecución completa pasó. No se cambió comportamiento clínico para acomodar pruebas.

Se formatearon únicamente los archivos nuevos del feature y su test con Prettier ya instalado, para facilitar revisión; sin dependencias nuevas. Build/lint y navegador integral corrieron sobre ese formato. No se modificaron migraciones históricas ni archivos clínicos de producción en esta fase.

Para la suite TypeORM se ejecutó un envoltorio Node local: crear `superkanes_context_test_<UUID>` con el DataSource de migraciones existente, migrar solo esa base, invocar `spawnSync(process.execPath,['test/typeorm.integration.cjs'], {env:{...process.env, POSTGRES_DB:nombreTemporal, DB_HOST:'127.0.0.1'}})`, comprobar status=0 y destruir conexiones/eliminar esa base en finally. No se ejecutó `test:integration` sobre la base de trabajo configurada. No se ejecutaron seeds ni migraciones de instalaciones/productivas; fixtures y objetos de almacenamiento se limpian por sus harness.

Converge, pase 1: 23 FR, 6 SC, 21 escenarios, 10 decisiones técnicas y 8 secciones constitucionales revisados. F1 partial/HIGH por verificación clínica amplia incompleta; cero missing/contradicts/unrequested adicionales. Se añadió T035 al final, sin reescribir spec/plan ni tareas existentes. Implement retomó con la autorización de checklist persistente. T035 ahora verificado por ejecución completa. README de ambos y PRs describen uso, permisos, recuperación y bases.

### Cierre de implementación y Git

Converge, pase final de código: F1 resuelto, sin nuevas brechas buildables (0 missing, 0 partial, 0 contradicts, 0 unrequested; ninguna severidad pendiente). Se revisaron 23 FR +6 SC +21 escenarios, 10 decisiones técnicas, 8 secciones constitucionales y las 35 tareas. El pase limpio no añade sección de convergencia vacía ni modifica spec/plan. Checklist humano integrity-ux.md permanece 0/16 por decisión del usuario; no se declara revisión humana aprobada.

Los screenshots que la prueba histórica de firmas regenera bajo specs/021 se copiaron a test-results/026-regression-* (ignorado) y se restauraron a su contenido original. Ningún artefacto histórico 001–025 queda modificado por las pruebas. Sin root Git; nunca se añadieron los repositorios hijos a otro repositorio.

Rama de ambos: `026-clinica-petshop`. Tras los commits de verificación, `git status --short --branch` de ambos mostró árboles limpios. Staged revisado por archivos explícitos y `git diff --cached --check` antes de cada commit. El cierre documental posterior solo registra esta evidencia, no altera aplicación ni pruebas. No merge, pull, rebase, push, PR remoto, despliegue ni publicación.

| Backend (orden) | Unidad |
|---|---|
| 46f009c | Constitución 2.9.0 |
| c948ea2 | Especificación, contratos, diseño y tareas |
| f27cdd2 | Persistencia, permisos y contexto |
| d2508c4 | Catálogo, entradas y ajustes |
| 9e29a62 | Venta/anulación atómica e idempotente |
| 1713867 | Métricas exactas y filtros |
| 8c9052e | Regresión completa, documentación y PRs |

| Frontend (orden) | Unidad |
|---|---|
| d47a7e7 | Selector de áreas y administración común |
| a8a4943 | Catálogo, inventario y entradas |
| cfe0d15 | Mostrador y anulación recuperable |
| 463ca3f | Panel real y recuperación con permiso revocado |
| 839913a | Regresiones clínicas/mostrador, legibilidad y guía |

Rangos de revisión: backend `8b9a2a5e2e69038de5cc0b87ff10bc253412b563..026-clinica-petshop`; frontend `8139c7cca2b3453273f62a15ed81333c2f180bfd..026-clinica-petshop`. Los SHA base siguen siendo ancestros de las ramas. No integrar backend directamente contra origin/main divergente: revisar/reconciliar baseline separadamente según pr-backend.md. Orden futuro: baseline revisado → migración Petshop1796600000000 → API → frontend → asignación explícita de permisos.

Límites restantes: revisión humana del checklist; reconciliación de base backend y migración/activación en la instalación elegida (fuera del encargo local); aviso preexistente de bundle; borradores/claves pendientes en memoria, perdidos si se cierra/recarga a pesar del guard. No decisiones de negocio monetarias pendientes ni pruebas requeridas omitidas. No se ensayó despliegue/producción ni restauración de backup porque están fuera del alcance; estrategia no destructiva documentada.

### Integración en main local — autorización posterior, 2026-12-06

El usuario pidió «acomoda todo en main» después de la entrega anterior. Esta instrucción autoriza integrar localmente el incremento y sustituye la restricción anterior de no hacer merge a main para esta acción. No autoriza publicación ni despliegue.

Se comprobaron ambos estados limpios, ramas/worktrees y divergencia después de `git fetch origin`: backend main 26 adelantados/8 atrasados; frontend 0/0. `git merge-base --is-ancestor main 026-clinica-petshop` confirmó que ambos podían avanzar directamente. Se ejecutaron `git switch main` y `git merge --ff-only 026-clinica-petshop` en cada repositorio:

- Backend: `8b9a2a5` → `486dccb` (8 commits del incremento).
- Frontend: `8139c7c` → `839913a` (5 commits del incremento).

`git diff --exit-code 026-clinica-petshop HEAD` aprobó en ambos: contenido idéntico a la entrega ya probada; no se repitieron pruebas de aplicación porque no hubo cambios de código ni resolución de conflictos. Las ramas de trabajo y sus commits se conservan. Este registro se añade como commit documental en main del backend. La raíz sigue sin Git.

No se integró origin/main, se reescribieron commits, publicaron ramas, ejecutaron migraciones ni desplegaron servicios. La divergencia remota histórica del backend permanece pendiente de reconciliación separada. Las descripciones de PR conservan las bases/rangos originales para una futura revisión remota; el incremento ya está incorporado en los main locales.

### Reconciliación con origin/main y sincronización solicitada — 2026-12-06

Tras ver la captura de VS Code (backend 8↓/35↑, frontend 5↑), el usuario pidió «acomoda todo». Esta petición amplía la anterior integración local a sincronizar los main con sus remotos, conservando ambos historiales. Agente se verificó limpio en main, 0/0 con origin/main (`c8d7898`), sin cambios que publicar.

- `git fetch origin` en los tres repositorios confirmó las divergencias de la captura. Se revisaron los ocho commits remotos backend y su base común. Los cambios de búsqueda documental ya eran equivalentes a los locales; lo nuevo era documentación SDD.
- Se creó `chore/sync-main-20261206` desde main backend `236bf82` y se ejecutó `git merge --no-ff --no-commit origin/main` (`3b8014a`). Hubo tres conflictos documentales: constitución, README e índice SDD.
- Resolución: constitución canónica 2.9.0 preservada byte a byte; README conserva todos los flujos locales y añade acceso a la constitución; índice incorpora requisitos/planes/evidencia remotos y elimina dos frases duplicadas de la integración histórica. Se conservan CONSTITUCION.md, backlog Jira y evidencia remota. Ningún código o migración se reemplaza por una versión antigua.
- `git diff --cached --exit-code HEAD -- src test package.json package-lock.json .specify/memory/constitution.md`: aprobado. Build y lint de ambos proyectos con Node 24.23.0: aprobados; permanece aviso previo de bundle frontend. Enlaces locales de documentación incorporada y ausencia de marcadores de conflicto: aprobados. Las pruebas integrales anteriores siguen correspondiendo al mismo código; no se repitieron pruebas de BD sin cambios de aplicación.
- Staged revisado con archivos explícitos y `git diff --cached --check`. La integración usa un commit con ambos padres, sin rebase ni force-push; después main local avanza por fast-forward. La publicación solicitada se hace con `git push origin main:main` usando la sesión GitHub configurada con permiso de escritura, sin cambiar cuenta global ni registrar credenciales. La comprobación final compara main/origin/main y el SHA anunciado por el remoto en cada repositorio.

La divergencia histórica queda reconciliada por este merge. Las restricciones anteriores de no integrar/publicar describen etapas ya superadas por las instrucciones posteriores del usuario. No se ejecutan migraciones, semillas ni despliegues como parte de la sincronización; el checklist humano conserva sus marcas pendientes.
