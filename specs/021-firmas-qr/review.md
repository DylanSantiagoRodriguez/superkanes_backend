# Revisión de bugs y experiencia de usuario

Fecha: 2026-12-06. Revisión acotada a flujos clínicos, consentimientos, editor, navegación y firma. No es una auditoría completa de todas las pantallas ni de servicios desplegados.

## Bug corregido

**P1 — El visor podía mostrar el contenido de la revisión anterior.** `ClinicalDocument` inicializaba Tiptap con `value` pero no sincronizaba nuevos valores en modo lectura. `Consultation` reutiliza el componente al cambiar la revisión, por lo que encabezado y texto podían corresponder a versiones diferentes. Se sincroniza exclusivamente el visor de lectura, sin reemplazar lo que se está escribiendo. La prueba de navegador cambia dos documentos sobre el mismo componente y verifica que desaparece el anterior. Archivos: `superkanes_frontend/src/features/clinical/ClinicalDocument.tsx`, `Consultation.tsx`, `test/signatures-browser.cjs`.

## Bugs pendientes detectados por inspección

1. **P2 — Extensión incorrecta al descargar un consentimiento que es imagen.** `superkanes_frontend/src/features/clinical/ClinicalConsents.tsx:129` impone `consentimiento.pdf`, mientras el almacenamiento admite también PNG/JPEG/WebP (`superkanes_backend/src/storage/clinical-document-files.ts`). Reproducción: emitir un consentimiento con una imagen adjunta y descargar el original desde ese botón. Se guarda contenido de imagen con extensión PDF. Propuesta: usar el nombre/MIME devuelto por el servidor. El nuevo Word usa su extensión `.docx` correcta.
2. **P2 — Cerrar el editor agrega pasos redundantes al botón Atrás.** `superkanes_frontend/src/features/workspace/RecordEditor.tsx:151` hace `pushState` al abrir; al cerrar por botón, la limpieza de la línea 165 hace `replaceState`, conservando una entrada adicional con la URL previa. Abrir/cerrar repetidamente acumula entradas y Atrás puede aparentar no hacer nada. Propuesta: una entrada identificada de navegación con salida coordinada, conservando el guard de cambios. Pendiente reproducir sobre el flujo completo, además del análisis del manejo de historial.

## Mejoras propuestas

| Prioridad | Mejora | Evidencia y beneficio |
|---|---|---|
| Alta | Borrador recuperable y guardado periódico con versión | Hoy el editor depende del guardado manual. Proteger notas ante cierre accidental o caída del navegador mediante borradores del backend, manteniendo If-Match y permisos. Requiere especificar concurrencia y recuperación antes de implementar. |
| Media | Búsqueda global en listados | `ResourceBrowser.tsx:183` filtra únicamente la página cargada y lo indica en la etiqueta. Permitir buscar en todas las páginas evita navegar una por una; conservar permisos y límites del servidor. No es un bug de la etiqueta actual. |
| Media | Cargar el editor bajo demanda | Build observado: paquete principal ~815 kB, ~252 kB gzip, con advertencia de Vite. Dividir pantallas/editor reduce descarga inicial. La página de firma y QR nuevos ya usan carga diferida. |
| Media | Reintentar la lista de consentimientos desde su error | `ClinicalConsents` presenta el fallo sin un botón específico para volver a cargar la lista. Añadirlo evita salir de la consulta. El nuevo componente de firma sí ofrece actualización. |
| Media | Generar consentimiento original y Word desde una misma fuente | Hoy el archivo original adjunto y la plantilla pueden diferir. La firma mantiene el hash del original y Word identifica su representación. Un flujo de generación común facilitaría que ambos tengan idéntico contenido y evitaría adjuntar manualmente archivos. |
| Baja | Deshacer el último trazo y pantalla de firma ampliada | El canvas ya ofrece limpiar, tacto, ratón y conserva trazos al girar. Deshacer reduce el esfuerzo cuando solo un trazo sale mal. |

## Mejoras incluidas y verificadas

- QR temporal/cancelable y confirmación automática en escritorio.
- Tutor elegido entre vínculos vigentes autorizados; validación repetida en servidor.
- Estado de envío, errores, reintento sin duplicados y limpieza de firma.
- Original accesible antes de aceptar; enlace PDF explícito para no dejar un visor móvil vacío.
- Firma visible y Word descargable al reabrir; imágenes y documentos privados.
- API por mismo origen y aviso de QR localhost, sin exponer servicios automáticamente. Captura compatible con navegadores sin `crypto.randomUUID`, manteniendo aleatoriedad criptográfica.
- Tipografía/fecha en español, controles táctiles de al menos 44 px y colores integrados con el tema.

Ver [evidencia](evidence.md) para pruebas y límites. Las propuestas y bugs pendientes de esta lista no se marcan como implementados.
