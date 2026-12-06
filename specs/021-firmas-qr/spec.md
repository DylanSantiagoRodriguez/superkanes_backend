# Feature Specification: SUPERKANES — Firma del tutor por QR

**Feature Branch**: feature/021-firmas-qr
**Created**: 2026-12-06
**Status**: Alcance solicitado por el usuario; decisiones de implementación documentadas
**Input**: Commitear trabajo existente, componente reutilizable para firmar consentimientos e historias desde canvas móvil por QR, incorporar imagen a Word y revisar bugs/UX. No operar deployed.

## Alcance del cambio

- Área: consentimientos e historias clínicas, tanto consulta como registros existentes.
- Actor: personal autorizado por organización/sede y tutor vigente autorizado para consentir.
- Actual: editor con formato, PDF y evidencia escaneada; no captura móvil ni exportación Word.
- Esperado: elegir tutor, generar QR temporal, revisar el documento en móvil, dibujar y subir firma; ver confirmación en escritorio y descargar Word con imagen.
- Incluye: componente compartido, sesiones de firma revocables, evidencia privada, Word y revisión documentada.
- Fuera de alcance: certificado criptográfico, verificación externa de identidad, importación/modificación arbitraria de Word, despliegues y cambios al agente.

## User Scenarios & Testing

### User Story 1 — Capturar firma (P1)

El personal selecciona un tutor vigente, genera un QR y presenta el documento. El tutor abre el enlace en su teléfono, revisa, firma con el dedo y pulsa Subir firma.

1. Con permisos, consentimiento pendiente o revisión cerrada, la firma se registra y aparece en escritorio.
2. Sin permisos, con otra organización/sede o tutor no autorizado, se rechaza sin cambios.
3. Un QR cancelado, expirado o correspondiente a una versión modificada no permite firmar.
4. Repetir la misma carga tras perder la respuesta confirma el mismo resultado; una carga distinta no reemplaza la firma.

### User Story 2 — Conservar y exportar (P1)

La firma queda ligada a una copia del contenido y a la identidad del tutor. Word contiene la imagen, fecha, versión e identificación del documento. Las revisiones cerradas permanecen intactas.

1. Historia: el Word contiene los campos de la revisión y el documento escrito con su formato básico.
2. Consentimiento: Word representa la plantilla publicada, procedimiento y alcance, incluye firma y referencia/hash del archivo original; el original permanece disponible y se presenta al tutor. No se afirma que sea una conversión del PDF adjunto.
3. Las firmas guardadas siguen visibles al reabrir el registro; solo usuarios autorizados pueden descargarlas.

### Edge Cases

Pantalla girada sin perder trazos; firma vacía o excesiva; doble toque; red interrumpida; cambio de tutor/vigencia/permisos/sesión del operador; múltiples QR simultáneos; almacenamiento no disponible; enlaces localhost inaccesibles desde teléfono.

## Requirements

### Functional Requirements

- FR-001: Reutilizar el mismo botón/flujo para consentimiento e historia; exigir registro persistido y versión actual.
- FR-002: QR de 10 minutos, cancelable y de un solo resultado. Solo permite consultar el documento escogido y aportar su firma, sin listar otros registros.
- FR-003: Comprobar nuevamente permisos, sede, tutor y versión al recibir la firma. Conservar Idempotency-Key y If-Match.
- FR-004: Canvas táctil con limpiar, instrucciones, confirmación de revisión y envío; rechazar imágenes vacías, animadas, inválidas o mayores de 1 MiB/2 megapíxeles.
- FR-005: Guardar firma y Word privados junto con contenido/identidad de ese momento, fecha y hashes. No sobrescribir documentos ni firmas.
- FR-006: En consentimiento, registrar aceptación con evidencia y transición pendiente → aceptado en una transacción. Conservar el flujo existente de rechazo.
- FR-007: Historia cerrada admite evidencia asociada sin modificar la revisión. Para corregir su contenido se mantiene la nueva revisión existente.
- FR-008: Mostrar estado, vencimiento, errores recuperables, vista previa y descarga Word; no anunciar éxito antes del commit.
- FR-010: Al cambiar la revisión seleccionada, el visor debe mostrar su documento actualizado para revisar el contenido correcto antes de solicitar firma.
- FR-009: Commitear cambios preexistentes y nuevos por repositorio; documentar revisión con prioridad y evidencia, sin despliegues.

### Key Entities

- Solicitud de firma: organización, operador/sesión, destino/version, tutor, copia documental, vencimiento, estado, archivos y hashes.
- Consentimiento/firma existente: aceptación y evidencia añadida usando contratos actuales.
- Archivo: imagen normalizada y Word privados.

## Success Criteria

- SC-001: Prueba con datos sintéticos completa QR → firma → confirmación → Word con imagen para ambos documentos.
- SC-002: Casos negativos de versión, vigencia, sede, organización, vencimiento, cancelación y replay preservan los datos.
- SC-003: Verificación local de compilación, lint, pruebas HTTP/BD/almacenamiento y navegador; limitaciones registradas.

## Assumptions

- El operador verifica presencialmente quién firma y selecciona al tutor; el QR no prueba identidad por sí solo.
- Se captura firma manuscrita como imagen; no es un certificado digital.
- Se firma historia cerrada para garantizar contenido estable. El QR usa el origen del frontend, accesible desde el teléfono; no se publica ningún servidor en esta tarea.
- Se conserva el PDF original de consentimiento. Word es la representación de la plantilla y datos registrados con evidencia, sin convertir archivos ajenos.
