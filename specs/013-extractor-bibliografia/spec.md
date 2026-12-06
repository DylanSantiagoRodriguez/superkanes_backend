# Extractor independiente de bibliografía veterinaria

## Hechos y alcance autorizado

Solicitud: añadir al agente, por separado, un extractor Python basado en la propuesta adjunta. Recopilar inicialmente 50 publicaciones de Europe PMC; no se adjuntaron PDF ni identificadores de 50 artículos concretos. El código del adjunto está incompleto.

Herramienta de preparación de un corpus público en `agente/veterinary-dataset`, fuera del runtime de Superkanes. Esta autorización explícita de Python no cambia el stack TypeScript/NestJS de la aplicación ni introduce servicios en producción. No modifica historias, RLS, permisos, contratos, dependencias del agente existente ni su índice. No integra automáticamente bibliografía con datos de pacientes.

## Requisitos

- CLI sin API key, límite total por directorio (50 predeterminado), especies all/dog/cat, keyword y salida configurable.
- Búsqueda paginada cursorMark, metadatos core, casos publicados y PDF disponibles. Filtro estricto CC BY/CC0; rechazar variantes NC/ND/SA y licencias ausentes.
- Conservar PDF original con SHA-256, texto completo extraíble por página (incluidas páginas vacías), metadatos, DOI, autores, revista, año, fuente, licencia y fecha de recuperación. No prometer OCR ni fidelidad de tablas/imágenes.
- Marcar extracción pendiente de revisión; páginas sin texto requieren OCR. Clasificación por palabras clave, nunca validación clínica automática.
- Deduplicar por PMCID, DOI y hash; reanudar desde registros persistidos. Escrituras atómicas por documento, bloqueo contra procesos simultáneos; agregados JSON/JSONL reconstruibles.
- Conservar registros anteriores cuando aumenta el límite o cambia la consulta. Registrar fallos y devolver estado incompleto si no se alcanza el objetivo; no inventar documentos.
- Analizador por especie, especialidad, revista, año y licencia. Dataset, entornos y logs excluidos de Git.

## Aceptación y límites

Pruebas sintéticas para licencias, paginación, duplicados, recuperación, integridad de PDF y páginas sin texto. Prueba pública de conectividad/descarga sin datos clínicos privados. La obtención de 50 depende de disponibilidad de fuentes y licencias; se informa el total real. No se sortean protecciones de descarga. Validación veterinaria y revisión de derechos de figuras quedan pendientes explícitos. No se ejecutan migraciones ni semillas.

## Decisiones

Usar Requests y PyMuPDF en entorno independiente; barra de progreso mediante contadores de consola sin otra dependencia. La fuente canónica de reanudación son registros individuales; metadata.json y dataset.jsonl se reconstruyen al arrancar y tras cada alta. Se conservan todas las páginas y el PDF, no solo resúmenes. El extractor no asegura que cada candidato sea un caso de mascota: se exige evidencia de especie en título/resumen y se marca revisión manual pendiente.

## Ampliación autorizada 2026-12-03: extracción sin PDF

Usuario autoriza ejecutar la extracción tras proponer HTML como entrada. No se localizaron artículos HTML descargados dentro del agente. El endpoint público fullTextXML de Europe PMC responde con artículos JATS completos, a diferencia de los enlaces PDF anteriores.

- Añadir extracción XML JATS desde API pública como alternativa al PDF, sin sortear bloqueos. Conservar XML original, generar HTML de lectura identificado como derivado, TXT completo y JSONL con secciones, tablas, referencias, pies de figura y vínculos de recursos no descargados.
- Añadir importación de HTML local con metadatos laterales explícitos (PMCID, licencia y URL), conservando bytes originales; no tratar páginas de error/abstracts como artículos completos. Seleccionar contenedor de artículo, retirar navegación/scripts sin ejecutar HTML.
- Licencia positiva CC BY/CC0; para XML corroborar licencia en el documento y PMCID frente al resultado de búsqueda. Identificar candidatos por especie en título y tipo de publicación, mantener revisión manual pendiente.
- `--format xml` conserva compatibilidad con PDF predeterminado. No exige disponibilidad de PDF para buscar XML. Originales y derivados con hashes verificables al reanudar.
- Imágenes, suplementos, fórmulas y orden de lectura pueden requerir revisión: inventariar recursos, no declarar completitud visual ni validación clínica. El HTML generado es lectura estática de texto/tablas, no copia de la web original.
- Ejecutar extracción con objetivo 50, verificar hashes/reanudación, registrar total real y pruebas de regresión. No indexar ni enviar a LLM sin otro incremento.
