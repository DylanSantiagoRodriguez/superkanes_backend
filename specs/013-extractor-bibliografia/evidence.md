# Evidencia — extractor bibliográfico independiente

Fecha de sesión: 2026-12-02/03, America/Bogota.

## Alcance y estado de trabajo

- Leída constitución canónica y AGENTS.md. Python está autorizado expresamente como herramienta separada de preparación de corpus, no como nuevo runtime del backend.
- Backend/frontend inicialmente limpios (`git -C … status --short`). Raíz y `agente/` sin `.git`; no se inicializaron repositorios ni se añadieron repositorios hijos a otro Git.
- Rama backend: `013-extractor-bibliografia`. Especificación creada antes del código. Código solicitado en `agente/veterinary-dataset`; esa carpeta no está versionada por el backend. Frontend sin cambios.
- Adjunto contiene una propuesta y fragmentos incompletos de código, no 50 archivos/identificadores de publicaciones. Se interpreta 50 como objetivo inicial de recolección, no como documentos suministrados.

## Implementación

CLI independiente con Requests/PyMuPDF, filtros estrictos de licencia, paginación, clasificación heurística, PDF original, texto por página, hashes, JSONL y metadatos. Registros individuales como fuente de reanudación; bloqueo de escritor y exportaciones atómicas reconstruibles. No usa datos privados, Azure ni LLM. No modifica el RAG.

## Comandos y observaciones

- `python3 --version`: Python 3.13.15. No se ejecutó código Node ni se modificó el runtime Node 24 de Superkanes.
- `python3 -m venv agente/veterinary-dataset/.venv`: entorno independiente creado.
- `.venv/bin/python -m pip install -r requirements.txt`: instalación en curso al iniciar este registro; resultados finales abajo.
- `python3 -m compileall -q …/extractor.py …/analyze.py …/tests`: correcto.
- `git -C superkanes_backend diff --check`: correcto.
- GET público Europe PMC `/webservices/rest/search`, `resultType=core`, `format=json`: respuesta real con metadatos, licencia y enlaces PDF. Consulta pequeña con `HAS_PDF:y` y `PUB_TYPE:"case reports"` devuelve candidatos CC BY; consulta más amplia superó 20 segundos en una prueba.
- Enlaces de documentación solicitados vía herramienta web: error de acceso. Se contrastó estructura de búsqueda mediante respuestas reales del servicio; no se afirma disponibilidad general de todos sus enlaces.
- Descarga de prueba de Europe PMC `PMC13759008?pdf=render` y NCBI `PMC13796153/pdf/?tool=EBI`: ambas devolvieron HTML, no PDF. No se añadieron al corpus.

## Limitaciones

No hay OCR, extracción de suplementos, validación veterinaria, entrenamiento ni integración con pacientes. Figuras/tablas pueden no quedar representadas completamente en texto; el PDF se conserva. Metadatos de licencia no sustituyen revisión del original/figuras. El objetivo de 50 no se presenta como alcanzado hasta obtener documentos válidos. No se ejecutaron migraciones, semillas ni pruebas de servicios clínicos porque no se modificaron.

## Resultados finales

- Instalación completada en entorno aislado: Requests 2.34.2, PyMuPDF 1.28.2; `pip check`: sin conflictos. La descarga de PyMuPDF tardó aproximadamente 8 minutos.
- Desde `agente/veterinary-dataset`, `.venv/bin/python -m unittest discover -s tests -v`: **10 pruebas correctas**. PDF sintético de dos páginas, una sin texto; cero datos reales de pacientes.
- Cobertura: lista positiva de licencias, preservación de página vacía, rechazo de HTML, cursores, duplicados por DOI/hash, reconstrucción de exportaciones, detección de corrupción, fallo de descarga sin alta, ampliación de límite sin sobrescritura, filtros antes de descargar y bloqueo exclusivo.
- `.venv/bin/python extractor.py --help`: correcto.
- `.venv/bin/python extractor.py --limit 50 --max-pages 1 --max-failures 3`: **salida 2, objetivo incompleto, 0 PDF válidos**. Búsqueda real ejecutada; tres candidatos filtrados y tres descargas fallidas. Se detuvo mediante límite explícito de fallos. No se sortearon protecciones ni se guardó HTML como PDF.
- Resultado persistido en `agente/veterinary-dataset/dataset/last_run.json`, fallos en `errors.log` (ambos excluidos del versionado).
- `.venv/bin/python analyze.py`: ejecutado sobre colección vacía, reporta cero documentos; no se presenta como corpus clínico validado.
- Pendiente externo: obtener los 50 originales desde enlaces públicos accesibles. Pendiente posterior: revisión veterinaria/licencias de originales, OCR cuando corresponda e integración con RAG autorizada por otra especificación.

## Ampliación y ejecución 2026-12-03: XML / HTML

- Solicitud: ejecutar extracción después de aceptar HTML como fuente alternativa. Búsqueda de nombres de archivos en agente y Descargas: no se identificó un conjunto de artículos HTML de entrada; no se procesaron documentos personales ajenos al alcance.
- Leída nuevamente constitución canónica. Actualizado `spec.md` antes de modificar extractor. Se conserva rama y trabajo previo; frontend sin cambios.
- GET público `https://www.ebi.ac.uk/europepmc/webservices/rest/PMC13611881/fullTextXML`: XML JATS real con cuerpo y licencia CC BY 4.0. Verificados PMCID y estructura, extracción inicial de 41.147 caracteres y 26 secciones. Se usa API de texto completo pública; no se eluden bloqueos PDF.
- Añadidos `fulltext.py`, `import_html.py`, soporte `--format xml`, originales y HTML derivados con hash, inventario de recursos no descargados, índice HTML navegable y analizador compatible con documentos sin páginas.
- Dependencia separada instalada: beautifulsoup4 4.15.0. Ningún cambio de dependencias en NestJS/React ni en requirements del agente raíz.
- `.venv/bin/python -m unittest discover -s tests -v` desde `agente/veterinary-dataset`: **16 pruebas correctas**, incluidas 10 regresiones PDF y 6 pruebas XML/HTML. Casos sintéticos: identidad/licencia XML, referencias/tablas/pies, HTML de bloqueo, limpieza/escape, importación local, integridad y reanudación XML.
- Hubo invocaciones de pruebas/analizador desde la raíz con ruta `.venv` incorrecta y después un descubrimiento sin módulo en sys.path; fallaron antes de ejecutar lógica. Corregido usando el directorio documentado; suite completa correcta.
- Ejecutado `.venv/bin/python extractor.py --format xml --limit 50 --max-failures 50`; resultado final al cierre de esta sección.
- No se promete completitud de imágenes, suplementos o fórmulas renderizadas: originales XML conservados; recursos identificados y marcados `downloaded: false`. HTML generado es una vista de texto escapado, no la página original de la editorial. Importación HTML local no se presenta como verificación automática de licencia.

### Resultado final de extracción sin PDF

- **50/50 documentos**, salida 0. 50 altas, 28 candidatos filtrados, 2 descartados por licencia XML ausente/ambigua/no permitida, 1 duplicado omitido. Registro de adquisición conservado en `dataset/acquisition_run.json`.
- 50 originales XML JATS, 50 HTML de lectura derivados, 50 TXT y 50 registros JSONL. **2.023.833 caracteres**, 845 secciones (incluyen subsecciones), 59 tablas y 1.525 referencias extraídas. Todas las licencias aceptadas: CC BY; corroboradas mediante URL de licencia en XML.
- 50 identificadores, DOI presentes y hashes originales únicos. `load_records` comprobó SHA-256 de originales, TXT y HTML para los 50 documentos; todos válidos. Conteos físicos y líneas JSONL comprobados con aserciones.
- Segunda ejecución `.venv/bin/python extractor.py --format xml --limit 50`: salida 0, 50 registros, sin altas ni duplicaciones; reconstruyó exportaciones y `dataset/index.html`. Conserva `last_run.json` de esta verificación.
- `.venv/bin/python analyze.py > dataset/analysis.json`: informe generado. Clasificación heurística no excluyente (30 etiquetas dog y 32 cat); no constituye conteo de pacientes ni validación de especie del caso. 50 registros pendientes de validación manual. XML no tiene paginación, por eso la suma de páginas no aplica.
- Revisión de títulos para detectar resultados manifiestamente ajenos al ámbito veterinario; no sustituye lectura clínica completa.
- `pip check`: sin conflictos. `compileall`: correcto. `git diff --check`: correcto. Suite final de **16 pruebas correctas**, incluyendo preservación de cabeceras/referencias dentro del artículo HTML.
- Frontend y datos clínicos sin cambios. Código y dataset permanecen en la carpeta independiente `agente/`, que no tiene Git propio; la documentación SDD reside en backend. No se inicializó Git ni se añadieron repositorios hijos.
- El corpus está extraído, **no indexado en el RAG**. Imágenes/suplementos no descargados, lectura de fórmulas/tablas pendiente de revisión. Los originales XML permiten auditar o repetir la extracción.

## Configuración Azure solicitada — 2026-12-03

- Azure CLI 2.94.0, sesión activa en Azure for Students. Consultados recursos Cognitive Services y sus despliegues, sin crear ni modificar recursos Azure.
- El endpoint local correspondía a `lumenTest`; despliegues `chat` (gpt-5-mini) y `embeddings` (text-embedding-3-small), ambos Succeeded. Otros recursos no se seleccionaron.
- Clave existente comparada en memoria con las claves del recurso: válida. No se imprimieron claves, tokens ni contenido de `.env`. No se rotaron credenciales.
- Normalizado únicamente `AZURE_OPENAI_ENDPOINT` en `agente/.env` a la URL base del recurso; nombres de despliegues y clave ya correctos. Variables no Azure preservadas. Archivo protegido con permisos 0600.
- Primera comprobación con urllib no verificó conectividad. Repetida con Requests del entorno del extractor: GET autenticado `/openai/v1/models`, HTTP 200.
- No se ejecutó inferencia, embeddings ni indexación. Esta verificación acredita acceso al endpoint y existencia de despliegues, no una prueba de generación de respuestas.
