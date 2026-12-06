# Evidencia parcial — 2026-12-04

## LangChain

Implementado en clinical/langchain_runtime.py con BaseChatModel, StructuredTool, mensajes AIMessage/ToolMessage y bind_tools/invoke. Conserva el cliente Azure instrumentado y los contratos de tools existentes. Dependencia langchain-core 1.9.0 explícita (ya instalada transitivamente). Tracing externo desactivado en el contexto de cada petición.

Desde agente: `/tmp/superkanes-agent-014-venv/bin/python -m pytest tests/clinical -q`: 60 aprobadas. El primer intento desde raíz no encontró tests/clinical; se corrigió el directorio y se ejecutó toda la suite clínica.

Prueba real directa con get_service(), ChatRequest y chat(): búsqueda dataset completada con 4 resultados y consulta de documento con 1 resultado, 1 fuente. Telemetría: 4 llamadas (incluye embeddings), 10959 tokens de entrada, 167 salida, 8685.1 ms totales, USD 0.003070 estimados. Sin escrituras de pacientes ni acceso a Nest en esa prueba. Agente local reiniciado con nueva implementación.

Referencias consultadas: https://docs.langchain.com/oss/python/langchain/models y https://docs.langchain.com/oss/python/langchain/tools .

## Formulario y backend — pendiente

Revisados PublicAgentDemo, RecordEditor y clinical-context. El formulario principal selecciona mascota, sede, cita, profesional, tutor y fecha, y permite motivo/documento. No se habilitan lecturas públicas hasta aclarar si se usarán registros sintéticos DEMO o registros privados con sesión. No se modificó todavía el formulario. No marcar esa parte completa.


## Despliegue autorizado

Publicado en Azure de prueba por solicitud explícita del usuario. Imagen `superkanes-clinical:langchain-20261204`, langchain-core 1.9.0. Build incremental sobre tools-20261204, `pip check` correcto. `docker compose up -d --no-deps --no-build clinical-assistant` completado; servicio healthy. Frontend conserva tools-20261204 (sin cambios adicionales pendientes de publicar); backend y volúmenes conservados. Sin migraciones.

Comprobaciones HTTPS anónimas: /probar-agente 200. /clinical-agent/demo/chat 200 para dataset+documento (4 y 1 resultados, una fuente, 10238.1 ms, USD 0.003130) y PubMed (3 resultados y fuentes, 5369.6 ms, USD 0.001558). /api/v1/resources/mascota y /clinical-agent/metrics responden 401. Import de ClinicalChatModel y versión 1.9.0 comprobados dentro del contenedor publicado.

## Formulario principal implementado localmente

/probar-agente reutiliza RecordEditor con modo temporal, RelationPicker, ClinicalDocument y ClinicalChat. Usa sesión y organización existentes para leer catálogo/perfil y relaciones del formulario. No monta resumen/agenda ni expone registros privados anónimamente. Sin botones de guardar o crear mascotas/tutores; submit bloqueado en modo temporal y adaptador demoFormApi con lista de lecturas permitidas y rechazo de escrituras/recursos ajenos. La selección de organización permanece visible. No se persiste el borrador ni se modifican contratos Nest.

Verificación con Node 24: build Docker correcto; lint sin avisos/errores; seis tests de contexto y restricciones de API aprobados. Frontend local reconstruido y recreado con --no-deps; BD y backend sin cambios. Advertencia preexistente de bundle >500 kB y aviso de etiqueta de volumen conservado por Compose (no se modificó).

Navegador local: login existente; mascota Nala DEMO, tutor asociado resuelto desde backend, sedes/citas/profesional cargados. Motivo editado sin guardar. El chat devolvió nombre y motivo exactos con costo/latencia, sin consulta bibliográfica innecesaria.

Se detectó rechazo por cita S1 inventada en respuesta descriptiva sin fuentes: schema evidence ahora maxItems=0 hasta recuperar fuentes. Mantiene validación posterior. Se añadió regresión; 61 tests clínicos aprobados. Consulta UI corregida respondió en 3.6 s, USD 0.000706 estimados.

Este cambio del formulario está disponible solo en local; no se desplegó en Azure en esta solicitud. El endpoint anónimo del agente permanece separado, pero la ruta UI del formulario exige sesión para leer datos del backend.


## Corrección de respuesta publicada

Usuario reportó fallo en Azure. Logs del agente confirmaron 502 de /clinical/chat tras una sola llamada al modelo. Se publicó únicamente la corrección de schema de citas (maxItems=0 mientras no hay fuentes recuperadas) como superkanes-clinical:langchain-citations-20261204. 61 tests clínicos aprobados antes de desplegar; servicio healthy después de recrear solo clinical-assistant.

Prueba HTTPS autenticada con contexto sintético: nombre/síntomas respondió 200 en 3817.8 ms sin herramientas; «que tiene el paciente» respondió 200 en 5067.3 ms y ejecutó buscar_casos_similares (2 resultados). En esta segunda prueba el modelo expresó insuficiencia sin citar fuentes: éxito técnico, no evidencia de calidad diagnóstica. Frontend/formulario no se desplegó en esta corrección; datos y backend conservados.
