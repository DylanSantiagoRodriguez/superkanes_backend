# Superkanes Backend

NestJS 11, TypeScript, Node.js 24 y PostgreSQL. Ver [constitución](CONSTITUCION.md) e [índice de requisitos, planes, tareas y flujo SDD](docs/sdd/README.md).

## Firma del tutor por QR (021)

El módulo `signatures` solicita una firma manuscrita para una revisión clínica **cerrada** o un consentimiento **pendiente**. El operador elige un tutor vigente autorizado y presenta un QR de diez minutos. El teléfono permite revisar ese documento, dibujar y subir la firma. Se conservan PNG, Word con imagen, identidad del tutor, contenido/version y hashes en almacenamiento privado. El consentimiento pasa a aceptado; la revisión cerrada no se modifica. Se mantiene el flujo de evidencia escaneada/rechazo.

La migración aditiva `Signatures1796500000000` crea las solicitudes con RLS, referencias por organización y evidencia inmutable. No tiene reversión destructiva. Respaldar PostgreSQL y MinIO juntos; corregir con otra migración o restauración coherente. Esta entrega solo ejecutó migraciones en bases temporales locales; no actualiza instalaciones ni despliega servicios.

Contratos:

- `GET/POST /api/v1/signatures/targets/{historia|consentimiento}/:id`: listar solicitudes/tutores y crear QR. POST recibe `{tutor_id}` con JWT, organización, `Idempotency-Key` y `If-Match` del documento.
- `POST /api/v1/signatures/sessions/:id/cancel`: cancelar con JWT, organización e `If-Match` de la solicitud. `GET .../:id/{image|word}` descarga evidencia con permisos del archivo y documento/sede.
- `GET /api/v1/signatures/public/view`, `GET .../document`, `POST .../submit`: capacidad temporal en `X-Signature-Token`. El envío usa multipart `file` PNG e `Idempotency-Key`; máximo 1 MiB/2 megapíxeles y 20 envíos/minuto/IP. Revalida sesión del operador, permisos/sede, profesional, tutor, estado y versión. Tras firmar solo confirma el resultado; no vuelve a exponer el documento al portador.

El token va en el fragmento de `/firmar#…`, nunca en rutas API ni parámetros de consulta; la base solo guarda su hash. El QR se genera localmente. Word de historia incluye campos narrativos y documento del editor con formato básico. Word de consentimiento representa plantilla, procedimiento y alcance e identifica el original con su hash; **no convierte el PDF adjunto**. El operador comprueba la identidad presencialmente; esta captura no emite certificados digitales.

Permisos reutilizados: lectura de documento, padres, mascota, sede, tutor y vínculo; actualización del documento para solicitar; `archivo.create/read`; además `firma_consentimiento.create` con alcance del consentimiento. En atención clínica solicita su profesional responsable. No se exponen URLs públicas de MinIO. Un fallo tras escribir en S3 puede dejar objetos sin metadatos, como en los adjuntos existentes; no eliminarlos automáticamente ante un commit incierto.

Verificar desde backend con Node 24 y servicios exclusivamente locales:

```sh
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
DB_HOST=127.0.0.1 POSTGRES_PORT=5432 S3_ENABLED=true S3_ENDPOINT=http://127.0.0.1:9000 TEST_STORAGE=true TEST_SIGNATURE_BROWSER=true npm run test:crud
```

El navegador requiere Vite en `http://127.0.0.1:5174` y Chromium instalado en frontend. Solo usa datos sintéticos y elimina la base temporal. `test/signatures.html` es un fixture de desarrollo, fuera del build. Ver [evidencia y límites](specs/021-firmas-qr/evidence.md) y [revisión de bugs/UX](specs/021-firmas-qr/review.md).

## Estructura

```text
src/
  config/       Validación de variables de entorno
  auth/         Contraseñas Argon2id, JWT, sesiones y guard global
  clinical/     Ficha, consulta, agenda, consentimiento y circuito de laboratorio
  storage/      Fotos, adjuntos privados y emisión de PDF clínicos
  resources/    Contratos, permisos, reglas de negocio, CRUD y OpenAPI
  modules/      47 módulos explícitos: entidad, controlador, servicio y DTO
  common/       Validadores y DTO de consultas compartidos
  database/     TypeORM, migraciones y transacciones con contexto de clínica
  health/       Estado del proceso y disponibilidad de BD
  app.module.ts Composición del monolito modular
  setup-app.ts  Prefijo, validación HTTP, CORS, Helmet y Swagger
  main.ts       Arranque y cierre ordenado
```

Se utiliza `@nestjs/typeorm` y TypeORM, con `pg` como driver. `synchronize` y `migrationsRun` están desactivados en la API. La migración inicial incorpora el esquema SQL diseñado, incluyendo triggers y RLS. Las migraciones se ejecutan desde el proyecto NestJS, con una conexión de propietario separada de la conexión de la API.

Ver [guía de migraciones](MIGRATIONS.md). Las 47 tablas tienen clases `@Entity`, columnas y relaciones explícitas en `src/modules`. Cada módulo registra su entidad mediante `TypeOrmModule.forFeature`, su controlador, servicio y DTO de creación, actualización y respuesta. El esquema inicial se conserva mediante migraciones SQL. Ver [estructura de módulos](MODULOS.md), [contrato y ejemplos de la API](CRUD.md) y [matriz de operaciones por tabla](CRUD_RECURSOS.md).

## Comandos desde esta carpeta

### Datos de demostración locales

Con Node.js 24 y la base migrada, `npm run seed:demo` valida la carga y revierte la transacción. Para guardar los datos, ejecuta `npm run seed:demo -- --apply` desde esta carpeta. Usa la conexión de propietario configurada para migraciones y solo admite PostgreSQL en `localhost` o `127.0.0.1`, fuera de producción.

La carga crea tres ejemplos relacionados por catálogo y registro operativo (mascotas, tutores, sedes, profesionales, citas, historia clínica, vacunación y peluquería), identificados como DEMO. Se puede repetir sin duplicarlos ni sobrescribir registros existentes. Las fechas de los ejemplos son octubre y noviembre de 2026.

Por defecto utiliza la organización del usuario `admin@superkanes.local`; puedes indicar `--email` y, si tiene varias organizaciones, `--organization` con el UUID correspondiente. Para crear atenciones desde esa cuenta, selecciona su profesional asociado: `Administrador · DEMO (tu usuario)`. Los otros dos profesionales tienen perfiles auxiliares sin credenciales ni roles de acceso. No se generan firmas, archivos, reportes emitidos ni envíos ficticios; los datos clínicos son sintéticos.

### Desarrollo y comprobaciones

```powershell
npm.cmd ci
npm.cmd run start:dev
npm.cmd run build
npm.cmd run start:prod
npm.cmd run lint
npm.cmd test -- --runInBand
npm.cmd run test:e2e -- --runInBand
npm.cmd run test:integration
npm.cmd run test:crud
npm.cmd run test:auth
npm.cmd run migration:show
npm.cmd run migration:run
```

El archivo de entorno raíz `../.env` se carga automáticamente en desarrollo. Las variables del proceso tienen prioridad. Compose proporciona directamente las variables necesarias; `.env` no se copia a la imagen.

`/api/v1/health/live` indica si HTTP funciona. `/api/v1/health/ready` verifica conexión, tablas esenciales y un rol sin privilegios de superusuario ni bypass de RLS. Un fallo devuelve 503 sin detalles de infraestructura. Liveness no depende de PostgreSQL.

Swagger: `/api/docs` cuando `SWAGGER_ENABLED=true`. Incluye autenticación local y los 47 recursos. Generar la clave JWT y aprovisionar al administrador según [AUTENTICACION.md](AUTENTICACION.md). Los CRUD requieren JWT, membresía y permisos; las altas usan Idempotency-Key y las modificaciones If-Match. Una versión desactualizada devuelve 412.

`GET /api/v1/resources` devuelve el catálogo autorizado para la organización: permisos efectivos de creación, edición y baja; campos obligatorios y gestionados por el servidor; referencias; valores por defecto; transiciones y efecto de la baja. Incluye `tutor_principal_id` como entrada obligatoria del alta de mascotas. El frontend consume este contrato; la API vuelve a comprobar permisos y reglas en cada petición. Las pruebas CRUD contrastan sus campos obligatorios con los DTO publicados en OpenAPI.

## Usuarios con acceso a varias organizaciones

El operador de plataforma dispone de **Usuarios y accesos** (también en **Configuración → Usuarios**). Puede crear una cuenta con nombre, correo y contraseña inicial, o buscar una cuenta existente por nombre/correo. Selecciona una o varias organizaciones activas y un rol para cada una. Los vínculos abarcan todas las sedes de la organización. La cuenta conserva su contraseña y sus roles anteriores; al vincular la propia cuenta se actualiza el selector de organizaciones sin cerrar sesión.

Si una organización todavía no tiene roles, puede crearse su primer **Administrador de organización** en la misma operación. Este rol administra sus recursos sin conceder privilegios de operador de plataforma. Las membresías inactivas requieren reactivación explícita desde Configuración; las cuentas inactivas o sin credenciales locales no se habilitan automáticamente.

Endpoints exclusivos del operador, con JWT:

- `GET /api/v1/auth/admin/users?search=...&after=...`: búsqueda por nombre/correo, páginas de 25 y cursor `page.next`.
- `GET /api/v1/auth/admin/organizations?usuario_id=...&after=...`: organizaciones activas, roles disponibles y vínculos del usuario, incluso sin membresía del operador en la organización destino.
- `POST /api/v1/auth/admin/users`: `{nombre,email,password,organizaciones:[{organizacion_id,rol_id}]}`.
- `POST /api/v1/auth/admin/users/:id/organizations`: `{organizaciones:[{organizacion_id,rol_id}]}`.

En una organización sin roles, sustituye `rol_id` por `crear_rol_administrador:true`. Ambos POST requieren `Idempotency-Key` UUID y admiten hasta 20 organizaciones distintas. La creación de cuenta, credencial, membresías y roles ocurre en una transacción: un vínculo inválido revierte toda la operación. Los reintentos no duplican cuentas ni asignaciones. Los roles se verifican dentro de su organización y las escrituras conservan la auditoría. No requiere migraciones nuevas.

`test/user-management.integration.cjs`, ejecutado por `test:crud`, cubre creación, vinculación, aislamiento, rollback, contraseña, permisos, concurrencia, paginación e idempotencia. Con `TEST_BROWSER=true` añade comprobaciones del flujo y presentación móvil desde Chromium. Solo usa la base temporal de pruebas.

## Acceso a datos por organización

`DatabaseService.withTenant()` recibe un contexto previamente autenticado y autorizado. Utiliza `DataSource.transaction()` y establece organización, usuario y petición con `set_config(..., true)`. TypeORM administra COMMIT, ROLLBACK y la conexión. Dentro del callback se debe usar exclusivamente el `EntityManager` recibido y sus repositorios, nunca un repositorio global fuera de esa transacción.

No crear este contexto desde datos no verificados de una petición. La función valida formato UUID, pero **no autentica ni verifica membresías**. Los endpoints usan `ResourceAccessService.run()`, que resuelve la identidad autenticada, verifica membresía y permisos y ejecuta la operación en una transacción. Las escrituras de tablas globales se reservan al operador de plataforma; no conceder superusuario a la API.

Las pruebas unitarias verifican esta frontera con TypeORM simulado; las pruebas HTTP simulan disponibilidad de BD. `test:integration` conecta al PostgreSQL real, comprueba el contexto después de COMMIT/ROLLBACK y verifica aislamiento de lectura y escritura. Los datos sintéticos se revierten al finalizar.

TypeORM establece conexión durante el arranque; una BD inaccesible puede impedir iniciar la aplicación. Una vez iniciado el proceso, liveness no consulta PostgreSQL y readiness sí lo hace.

## Extensión del backend

Los contratos comunes cubren identidad, tutores, mascotas, historia, vacunas, agenda y peluquería. La carga de archivos clínicos y la emisión de PDF tienen casos de uso específicos con autorización explícita. El envío de comunicaciones todavía requiere integrar un proveedor. La tabla disponible no implica que su proceso completo esté implementado.

`test:crud` verifica JWT firmado, HTTP y PostgreSQL reales en una base temporal: 47 listados, altas de los 44 tipos permitidos, GET/PATCH, bajas, aislamiento, versiones y reglas clínicas. El contenedor se ejecuta como usuario `node`; la API no recibe las credenciales del propietario de PostgreSQL.

## Fotos de pacientes, MinIO y documentos clínicos

La ficha de mascota permite subir una foto principal junto al nombre y demás datos del paciente. Se reutiliza `foto_archivo_id`: los archivos están en MinIO y sus metadatos en PostgreSQL. Se aceptan JPEG, PNG y WebP de hasta 10 MiB y 40 megapíxeles; el servidor decodifica, retira metadatos, reduce a 2400 px y guarda WebP con SHA-256. No se admiten SVG ni imágenes animadas. La foto se vincula al pulsar **Guardar** en la ficha; quitarla o sustituirla conserva el archivo anterior.

En **Historia clínica → Revisiones clínicas → Nuevo registro / Editar**, el campo **Documento de historia clínica** ofrece títulos, negrita, cursiva, subrayado, listas, alineación y una estructura clínica inicial. Admite hasta 200.000 caracteres de texto y 1 MiB de JSON. Guarda explícitamente con el botón del formulario; no hay autoguardado ni edición simultánea en tiempo real. Se mantienen los campos clínicos anteriores, `If-Match`, auditoría y la inmutabilidad de revisiones cerradas. La vista de detalle muestra el formato guardado.

### Arranque Docker en una instalación nueva

Requiere Docker Compose moderno (incluido con Docker Desktop / OrbStack) y las credenciales PostgreSQL de `.env` completas. No copiar `.env.example` sobre una configuración existente.

```sh
# Desde superkanes_backend/, después de npm ci
npm run auth:setup
npm run storage:setup
docker compose up -d --build
```

Servicios locales: aplicación Docker `http://127.0.0.1:5173`, API `http://localhost:3000/api/v1`, MinIO S3 `http://localhost:9000`, consola MinIO `http://localhost:9001`. PostgreSQL aislado se publica en `localhost:5433`. Si ya tienes Vite escuchando en IPv6, `localhost:5173` puede abrir ese servidor; la dirección `127.0.0.1:5173` abre Docker. Los puertos se pueden cambiar mediante las variables `*_PORT` de Compose. Para cambiar el origen web, actualizar también `CORS_ORIGINS`.

`storage:setup` genera contraseñas aleatorias sin imprimirlas y conserva las existentes. La consola usa `MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` de `.env`. La API solo recibe `S3_ACCESS_KEY` / `S3_SECRET_KEY`, con acceso de lectura/escritura al bucket, sin administración ni borrado. No usar variables `VITE_` para secretos. El bucket es privado y tiene versionado; el navegador carga fotos a través de la API autenticada, sin credenciales S3 ni URLs públicas.

MinIO y `mc` se compilan desde versiones oficiales fijadas en `docker/*.Dockerfile`; la primera compilación tarda varios minutos. Las imágenes históricas públicas ya no se pudieron descargar al verificar esta integración. Se utiliza la [versión oficial con corrección de seguridad de octubre de 2025](https://github.com/minio/minio/releases/tag/RELEASE.2025-10-15T17-29-55Z). El repositorio comunitario está archivado; revisar su mantenimiento antes de un despliegue de producción. Compose configura un entorno local, con puertos limitados a loopback.

### Usar los datos locales existentes

Si PostgreSQL ya funciona en el host usando las credenciales de `.env`, usar la variante que conecta a esa base en lugar de inicializar otra:

```sh
docker compose -f compose.yaml -f compose.existing-db.yaml up -d --build
```

El servicio `migrate` aplica las migraciones pendientes con el propietario y termina antes de arrancar HTTP. La API utiliza exclusivamente `superkanes_app` con RLS. Esta variante no copia ni reemplaza datos.

Para incorporar un volumen existente a Compose, configurar `POSTGRES_IMAGE`, `POSTGRES_VOLUME_NAME`, `POSTGRES_VOLUME_EXTERNAL=true` y `POSTGRES_DOCKER_PORT` con la versión PostgreSQL compatible, el nombre del volumen y el puerto local. No montar un volumen de PostgreSQL en dos servidores simultáneamente. La variante `compose.existing-db.yaml` es para bases que continúan ejecutándose fuera de este Compose.

Para desarrollo con Node.js 24 y PostgreSQL local:

```sh
docker compose up -d minio minio-init
npm run migration:run
npm run start:dev
# En otra terminal: cd ../superkanes_frontend && npm run dev
```

Una instalación nueva tiene la base vacía. Crear su primer usuario con el script existente (contraseña solicitada en terminal, nunca como argumento):

```sh
POSTGRES_PORT=5433 npm run admin:provision -- --email admin@tuclinica.com --organization 'Tu clínica' --apply
```

### Contratos y operación

- `POST /api/v1/storage/photos`: multipart con un único campo `file`, JWT, `X-Organization-Id` e `Idempotency-Key` UUID; requiere `archivo.create` y `archivo.read` de organización. Devuelve `{data: archivo}` tras persistir objeto y metadatos. Repetir la misma clave/carga devuelve el mismo archivo durante 24 horas; cambiar la carga con esa clave devuelve 409.
- `GET /api/v1/storage/:id/content`: requiere `archivo.read`, devuelve imagen WebP con `Cache-Control: private, no-store`; comprueba organización, bucket, estado, categoría y hash. No permite acceder anónimamente.
- `POST/PATCH /api/v1/resources/revision_clinica`: acepta `documento` nullable con un subconjunto validado de JSON Tiptap. Rechaza HTML estructural, enlaces, medios embebidos, atributos ajenos y tamaños excesivos. Los textos se muestran como texto; no se inyecta HTML del usuario.
- La subida de la imagen y el guardado de la ficha son pasos distintos: un abandono del formulario puede dejar un archivo privado sin vínculo. Un fallo de PostgreSQL después de subir a S3 también puede dejar un objeto sin metadatos. No se borra automáticamente por riesgo de perder evidencia tras un resultado de commit incierto. Revisar archivos/objetos sin referencia, antigüedad y respaldos antes de eliminarlos.
- Conservar y respaldar **ambos** volúmenes: PostgreSQL y MinIO. `docker compose down` los conserva; `down -v` elimina los volúmenes administrados por Compose; el volumen externo existente se conserva. La migración `ClinicalDocument1793700000000` es aditiva; su reversión automática está bloqueada para preservar historias. Ante una incidencia, restaurar un respaldo coherente o aplicar una migración correctiva.
- Para desactivar temporalmente almacenamiento en Node, usar `S3_ENABLED=false`: las demás funciones siguen disponibles; las cargas devuelven 503. Compose habilita MinIO explícitamente.

### Verificación

```sh
npm run build
npm run lint
npm test -- --runInBand
# Ajustar POSTGRES_PORT al puerto de la base local; Compose usa 5433 por defecto.
# test:crud y test:auth crean y eliminan una BD temporal.
POSTGRES_PORT=5433 TEST_STORAGE=true npm run test:crud
POSTGRES_PORT=5433 npm run test:auth
```

La suite de fotos usa MinIO real y elimina solo sus propios objetos al terminar. Para verificar además la UI con Chromium: en el frontend ejecutar `npx playwright install chromium` y `npm run dev -- --port 5174`; luego ejecutar en backend `POSTGRES_PORT=5433 TEST_STORAGE=true TEST_BROWSER=true npm run test:crud`. La sesión de prueba se inyecta en el navegador, mientras las lecturas/escrituras de pacientes y documentos usan la API y la base temporal reales. El login tiene su propia suite de autenticación.

### Historia directamente desde una atención

**Historia clínica → Atenciones clínicas → Nuevo registro** ahora permite redactar el documento en el mismo formulario. **Ir al documento** lleva al editor, que trae una estructura clínica inicial. **Guardar atención e historia** crea la atención y su primera revisión en una sola transacción; requiere `atencion_clinica.create` y `revision_clinica.create`, con su alcance de sede. Los reintentos usan una única `Idempotency-Key`.

El profesional se obtiene de la sesión mediante `GET /resources/atencion_clinica/autor`: no se ofrecen autores ajenos a la cuenta. Si no hay perfil vinculado, se muestra una indicación para solicitarlo al administrador. El servidor sigue verificando autoría. El nuevo endpoint `POST /resources/atencion_clinica/con-historia` añade `motivo_consulta` y `documento` al contrato de alta de atención; el CRUD anterior permanece compatible.

En **Ver detalle** de una atención, **Leer historia** y **Editar historia** permiten acceder a sus revisiones. Las revisiones cerradas solo admiten lectura; las correcciones siguen creando una nueva revisión. Si una atención existente todavía no tiene historia, **Escribir historia clínica** abre el formulario con la atención y número inicial preseleccionados.

## Consulta veterinaria integrada

Desde **Mascotas → Ver detalle → Abrir ficha clínica** se consultan antecedentes y se inicia una atención con paciente precargado. La consulta reúne notas SOAP, examen físico, mediciones con unidades controladas, diagnósticos, prescripciones, documentos, consentimientos y laboratorio. El profesional se toma de la sesión. El guardado de notas y detalles es transaccional; el cierre conserva un original inmutable. Una corrección copia los registros autorizados a una revisión vinculada y exige motivo.

La especificación y matriz funcional canónicas están en [002-flujo-clinico](specs/002-flujo-clinico/spec.md). La aplicación conserva el monolito y las entidades clínicas existentes. Las órdenes, resultados y eventos de laboratorio son un caso de uso específico, fuera del CRUD genérico.

### Contratos incorporados

Todos los caminos siguientes llevan el prefijo `/api/v1`, JWT y `X-Organization-Id`.

| Camino | Operación |
|---|---|
| `GET /resources/clinica/pacientes/:id` | Cabecera y resumen con permisos por fuente |
| `GET /resources/clinica/pacientes/:id/registros/:section` | Historial y secciones paginadas, con búsqueda y fechas |
| `GET /resources/clinica/revisiones/:id` | Notas y detalles autorizados de una revisión |
| `POST /resources/clinica/revisiones/:id/guardar` | Notas y operaciones de detalle atómicas; cierre explícito |
| `POST /resources/clinica/revisiones/:id/corregir` | Corrección vinculada con copia de detalles y motivo |
| `POST /resources/clinica/consentimientos/:id/responder` | Aceptación o rechazo con tutor autorizado y evidencia |
| `GET /resources/clinica/agenda` | Citas en un intervalo máximo de 31 días |
| `PATCH /resources/clinica/citas/:id/llegada` | Llegada con fecha del servidor |
| `GET /resources/clinica/laboratorio/permisos` | Capacidades de laboratorio de la sesión |
| `GET /resources/clinica/laboratorio/atenciones/:id/ordenes` | Órdenes con resultados y trazabilidad |
| `POST /resources/clinica/laboratorio/ordenes` | Solicitud de exámenes |
| `POST /resources/clinica/laboratorio/ordenes/:id/avanzar` | Muestra, proceso, resultado, interpretación, comunicación o cancelación |
| `POST /storage/clinical/revisiones/:id/adjuntos` | PDF o imagen original de hasta 10 MiB |
| `POST /storage/clinical/revisiones/:id/reportes/:type` | PDF de historia de consulta, receta o indicaciones desde revisión cerrada |
| `GET /storage/clinical/:id/content` | Descarga privada con validación de hash y alcance clínico |

Las escrituras coordinadas usan `Idempotency-Key`; las modificaciones de revisión, consentimiento, llegada u orden comprueban `If-Match`. El servidor vuelve a verificar los permisos de cada detalle involucrado. La lectura de mascota no concede automáticamente acceso a su historia.

PDF e imágenes se validan mediante parser/decodificación; esto no equivale a un antivirus. Las imágenes diagnósticas conservan los bytes originales. Los PDF emitidos conservan snapshot, fuentes versionadas, hash y archivo privado. `pdf-lib` y `@pdf-lib/fontkit` permiten generar PDF con Noto Sans, cuya licencia OFL se conserva en `assets/fonts`. No se calculan dosis ni se generan interpretaciones clínicas.

### Migraciones de esta entrega

Se añaden cinco migraciones, sin editar las históricas:

| Migración | Cambio |
|---|---|
| `1794316000000-clinical-exam` | Examen físico narrativo |
| `1794317000000-clinical-detail-version` | Cambios de detalles incrementan la versión de su revisión |
| `1794318000000-clinical-consent` | Consentimiento clínico y rechazo documentado, conservando peluquería |
| `1794319000000-appointment-scheduling` | Llegada y exclusión de reservas solapadas por responsable |
| `1794320000000-laboratory-workflow` | Órdenes, resultados inmutables, eventos, permisos, RLS e historial |

La migración de agenda requiere `btree_gist`. Si existen reservas activas solapadas, falla sin borrar citas; resolver cada conflicto con el personal responsable antes de reintentar. Los intervalos son `[inicio,fin)`: dos citas adyacentes son válidas. Las citas sin responsable no reservan a un profesional.

Ejecutar las migraciones con el trabajo de migración existente, antes de iniciar la nueva API; no usar `synchronize`. La API conserva su rol limitado. Respaldar PostgreSQL y objetos MinIO de forma coherente. La reversión destructiva está bloqueada: ante una incidencia, usar una migración correctiva o restaurar un respaldo coherente. Los permisos nuevos `orden_laboratorio.read/create/update` requieren asignación explícita a los roles ordinarios y respetan el alcance de sede.

Esta entrega se verificó en bases efímeras; las migraciones no se aplicaron a la base de trabajo existente y no se realizó un despliegue.

### Pruebas del flujo clínico

Con Node.js 24, PostgreSQL local y MinIO configurado:

```sh
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
npm run test:auth
# Vite debe estar escuchando en localhost:5174 y Chromium instalado.
TEST_STORAGE=true TEST_BROWSER=true TEST_FRONTEND_URL=http://localhost:5174 npm run test:crud
```

La suite comprueba transacciones, permisos y sedes, organizaciones ajenas, cursores, conflictos de versión, rechazo de cambios en historias cerradas, correcciones, evidencia de consentimiento, reservas simultáneas, laboratorio y PDF reales. Chromium verifica el flujo integrado, renovación de sesión mientras se escribe, reintento tras perder la respuesta de un guardado confirmado, protección de formularios y presentación móvil. Las cuentas y registros son sintéticos; los fixtures eliminan su base y sus objetos al finalizar. `test:integration` es una suite diferente que utiliza la base configurada con transacciones revertidas; no ejecutarla sobre una base productiva.

### Límites actuales

- Diagnósticos y tratamientos históricos se muestran con su fecha; falta un ciclo explícito de problemas activos/resueltos y de suspensión de tratamientos. No se deduce actividad del registro más reciente.
- Se generan documentos de una consulta; quedan pendientes la exportación longitudinal completa y formatos específicos de certificados.
- Guardado explícito, sin recuperación offline ni autoguardado. Los cambios sin guardar permanecen en memoria mientras la sesión sigue vigente.
- La agenda evita solapes, pero no gestiona turnos laborales, vacaciones o recurrencias. Los recordatorios se programan; no hay envío externo conectado.
- Consentimiento documental con evidencia escaneada; no se presenta como firma electrónica certificada ni se afirma validación legal del formato.
- Hospitalización, anestesia, administración/dispensación de medicamentos, inventario y caja no tienen un circuito especializado en esta entrega.
- La auditoría de dependencias de producción del backend mantiene tres avisos moderados transitivos; cero altos o críticos en la comprobación de esta entrega. No se forzaron cambios incompatibles de TypeORM.


## Archivo automático del documento del editor en MinIO

El guardado de `documento` en una revisión clínica ahora archiva su JSON validado y con formato en MinIO. Cubre **Guardar atención e historia**, el alta/edición de revisión, el guardado coordinado y la corrección vinculada. Se normalizan estilos que produce el navegador al pegar contenido: colores RGB, estilos vacíos, nombres de fuentes entre comillas y tamaños compatibles en píxeles. Permanecen las restricciones de estructura, tamaño, atributos y contenido activo.

La migración adicional `1794321000000-clinical-document-archive` crea `vet.documento_clinico_version`. La relación explícita contiene `organizacion_id`, `mascota_id`, `atencion_id`, `revision_id`, `archivo_id`, versión de revisión, fecha y autor. Las claves foráneas compuestas impiden vincular un archivo histórico a otro paciente o atención. El paciente se determina en servidor desde la atención; no se toma de los atributos del editor.

Los objetos usan la ruta `{organizacion}/clinical/pacientes/{mascota}/revisiones/{revision}/{archivo}.json`. Cada cambio documental genera un objeto y un registro inmutables; no se sobrescribe la versión anterior. Guardar contenido sin cambios no duplica el archivo. La versión S3, SHA-256 y tamaño se registran en `archivo`. PostgreSQL conserva también el JSON de trabajo para compatibilidad con el editor y los reportes existentes; el mismo contenido normalizado origina ambos registros dentro del caso de uso, sin una segunda vía de edición del archivo.

Se requiere MinIO y permisos `archivo.create/read`, además de los permisos clínicos. Un fallo de almacenamiento devuelve `503` y revierte la escritura clínica. Un objeto subido cuyo commit resulte fallido o incierto puede quedar privado sin vínculo; no se elimina automáticamente. Las notas aún no guardadas permanecen en el formulario para reintentar.

`GET /api/v1/storage/clinical/pacientes/:id/documentos` lista 25 versiones por página, con `after` UUID y filtro opcional `revision_id`. Requiere acceso al paciente, a la revisión/sede y al archivo. La descarga existente `GET /api/v1/storage/clinical/:id/content` verifica estos enlaces, permisos y hash. Se puede abrir el documento en la ficha del paciente y descargar el JSON original. Los PDF emitidos desde revisiones cerradas siguen siendo documentos distintos.

Los documentos previos a esta función se conservan en su revisión. No se reescriben historias cerradas ni se afirma que ya estén archivadas. El siguiente guardado autorizado de un borrador con documento crea su archivo si falta. Recuperación: migración correctiva o respaldo coherente de PostgreSQL y MinIO; la reversión destructiva está bloqueada.

La [especificación 003](specs/003-documentos-paciente-minio/spec.md) contiene alcance y aceptación. Verificado con 25 pruebas unitarias, 4 pruebas HTTP de aplicación, compilación/lint y suite integrada de 423 comprobaciones HTTP más Chromium/MinIO reales: pegar formato, guardar/reabrir, descargar el archivo, permisos por sede/organización, hash, versiones, correcciones y rollback ante almacenamiento indisponible.

## Incremento SDD 007: búsqueda documental

En Documentos del editor se puede buscar por el identificador UUID existente de una
versión, completo o parcial (3–36 caracteres hexadecimales o guiones, sin distinguir
mayúsculas). La búsqueda se ejecuta en servidor y conserva paciente, revisión, permisos
y paginación. Limpiar restaura el listado; abrir y descargar mantienen su contrato.
El GET documental admite `codigo` opcional; no hay migraciones ni dependencias nuevas.
Desplegar backend antes de frontend. [Especificación](specs/007-busqueda-documentos/spec.md)
y [flujo Codex/SDD](docs/sdd/README.md).

### Agenda de baño/peluquería y recepción (010)

La reserva se crea como cita de tipo `peluqueria`, con inicio y sin duración inventada
(`fin: null`). Clínica y vacunación conservan fin obligatorio. Los selectores
mascota/tutor admiten `linked_to` y filtran vínculos con `vigente_hasta IS NULL`.

`POST /api/v1/resources/clinica/citas/:id/ingreso-peluqueria`, cuerpo `{}`, requiere
`Idempotency-Key`, `If-Match`, `cita.update` y `servicio_peluqueria.create` en la sede.
Crea recepción y actualiza llegada en una transacción, con hora del servidor. El
consentimiento queda pendiente (no genera documento, firma ni aceptación).
El responsable y teléfono se completan en Peluquería antes de iniciar el servicio;
se conserva la validación de consentimiento firmado antes del inicio.

Requiere migración `GroomingReservations1794900000000` antes de ejecutar esta versión.
Ejecutarla con el procedimiento de migraciones existente y credenciales de propietario.
No se ejecutan migraciones al iniciar la API. El rollback rechaza registros con fin,
responsable o teléfono nulos: no inventa datos ni elimina reservas. No volver a una versión
que asume esos campos obligatorios mientras existan registros pendientes: reconciliarlos
explícitamente antes de revertir esquema y código.

Prueba integral local (base temporal):
`TEST_RELATION_BROWSER=true TEST_FRONTEND_URL=http://localhost:5174 npm run test:crud`.
Incluye los navegadores de relaciones e ingreso; requiere frontend dev en ese puerto.

### Firma de borradores (023)

Aplicar la migración `DraftSignatures1796501000000` con el servicio separado de migraciones antes de actualizar la API. Admite revisión en borrador o cerrada. La unicidad de firmas de historia es por revisión y versión; consentimiento conserva unicidad por documento. El listado incluye `version_documento` y `vigente`; un cambio posterior (incluido cierre) exige nueva firma, conservando evidencia/Word anterior. No elimina datos; recuperación mediante migración correctiva, sin rollback destructivo. `TEST_STORAGE=true npm run test:crud` verifica borrador firmado, cambio de versión, QR obsoleto, nueva firma y evidencia previa en PostgreSQL/MinIO locales.

### Captura antes de registrar (025)

`POST /signatures/captures/options` consulta tutores por contexto autorizado; `POST /signatures/captures` prepara snapshot temporal con Idempotency-Key, sin filas clínicas/archivos. GET de captura/imagen y cancelación son privados del mismo operador y sesión. Móvil usa `/signatures/public/capture-view` y `capture-submit` mediante capacidad en cabecera. TTL diez minutos, cinco capturas por operador y cien globales; memoria acotada, limpieza periódica, pérdida al reiniciar. Esta fase requiere una sola instancia del servicio; no es almacenamiento duradero ni soporta reparto entre réplicas.

`POST /signatures/captures/:id/attach` con revision_id e If-Match verifica snapshot normalizado, paciente/sede, tutor y permisos; liga a un único destino y reutiliza PNG/Word privado. Guardado y asociación son operaciones separadas: UI distingue registro guardado/firma pendiente y reintenta solo la asociación. No hay migración. `TEST_STORAGE=true TEST_CAPTURE_BROWSER=true npm run test:crud` verifica ausencia de filas/archivos antes de guardar, controles de acceso, caducidad, concurrencia, Word y captura móvil real en base efímera local. Frontend `node test/draft-signature-browser.cjs` verifica no escribir al cargar/capturar y reintentar asociación sin duplicados.

## Petshop interno (026)

La aplicación comparte sesión, organización y administración entre **Clínica** (incluida peluquería) y **Petshop**. Petshop ofrece catálogo por organización, existencias por sede, entradas/iniciales, ajustes auditables, ventas de mostrador, anulación total y métricas. No requiere mascota ni tutor y no incluye ecommerce, pagos, facturación, devoluciones parciales, transferencias ni consumos clínicos automáticos.

Los importes se reciben/devuelven como cadenas de pesos COP enteros. Las cantidades son unidades enteras. El precio final no calcula ni desglosa impuestos; solo el ticket promedio redondea al peso, mitades hacia arriba. El panel agrega todos los registros autorizados con días completos `America/Bogota`; excluye ventas anuladas de su período original. Las existencias bajas son actuales y el importe vendido no representa utilidad.

El contrato es `/api/v1/petshop` con JWT y `X-Organization-Id`. Las altas/acciones POST requieren `Idempotency-Key`; producto, umbral y anulación usan `If-Match`. La idempotencia comercial se conserva sin caducidad y vuelve a comprobar permisos antes de recuperar un resultado. Venta, líneas y movimientos comparten una transacción y bloqueos de saldo; nunca se expone stock como CRUD editable. Anular exige motivo y confirmación de que toda la mercancía permanece o regresó físicamente al inventario.

Los ocho permisos nuevos no se asignan automáticamente. Configurar roles/permisos/asignaciones mediante la administración común:

| Permiso | Alcance |
|---|---|
| `petshop.product.manage` | Organización completa: catálogo y precios |
| `petshop.inventory.read` | Organización o sedes: saldos, movimientos y entradas |
| `petshop.receipt.create` | Organización o sedes: recepción/inicial e historial de entradas |
| `petshop.stock.adjust` | Organización o sedes: ajustes con motivo y umbrales |
| `petshop.sale.create` | Organización o sedes: mostrador y disponibilidad |
| `petshop.sale.read` | Organización o sedes: historial y detalle de ventas |
| `petshop.sale.cancel` | Organización o sedes: consulta y anulación total |
| `petshop.metrics.read` | Organización o sedes: panel |

Cualquier permiso Petshop permite consultar el catálogo básico. Vender/ajustar permite leer saldos en las sedes concedidas, sin dar acceso al historial/costos ni a Clínica. Se conserva la excepción existente del administrador de plataforma.

La migración aditiva **`Petshop1796600000000`** incorpora seis tablas con RLS, claves compuestas, auditoría, inmutabilidad y actualización de saldo por movimientos. Aplicar después de las migraciones del baseline revisado y antes de la API; integrar frontend después del backend compatible. No modificar migraciones anteriores. `down` rechaza borrar el historial: recuperar con migración correctiva o respaldo coherente de PostgreSQL y, para la aplicación completa, MinIO. No eliminar movimientos, ventas ni claves idempotentes. `synchronize`/`migrationsRun` permanecen desactivados en HTTP.

Ver [contratos](specs/026-clinica-petshop/contracts/api.md), [pruebas locales](specs/026-clinica-petshop/quickstart.md), [evidencia](specs/026-clinica-petshop/evidence.md) y [base de revisión backend](specs/026-clinica-petshop/pr-backend.md). `TEST_PETSHOP_BROWSER=true` en `test:crud` añade Chromium→API→PostgreSQL con fixtures sintéticos, respuestas perdidas, renovación, organización y métricas. Solo se han aplicado migraciones a bases temporales locales; esta entrega no migra instalaciones ni publica servicios.
