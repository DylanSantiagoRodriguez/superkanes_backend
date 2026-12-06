# Evidencia 2026-12-04

Implementado nearest() independiente en Retriever; conserva filtro de especie y ranking híbrido, omite umbral clínico solo para vecinos visuales. Chat recupera vecinos después de validar respuesta in_scope usando contexto actual, pregunta y respuesta; deduplica hasta cuatro artículos locales. No modifica fuentes citadas, no registra búsqueda automática como tool calling del modelo. Estado nearest_cases_status; fallos conservan respuesta y casos locales obtenidos antes. Abstenciones farmacológicas conservan vecinos; preguntas fuera de alcance no buscan.

Verificación: Python venv, `python -m pytest tests/clinical -q` desde agente: 63 aprobadas. Incluye respuesta directa, PubMed con vecinos locales, fallo de índice y separación de especie con Chroma. Hubo un intento inicial desde raíz que no encontró tests; corregido el directorio. Un intento de editar test con ruta prefijada desde agente no modificó archivo; corregido antes de prueba final.

Publicado únicamente agente como superkanes-clinical:local-cases-20261204, con docker compose up -d --no-deps --no-build clinical-assistant. No cambios en formulario desplegado, Nest ni datos. Pruebas HTTPS /demo/chat: respuesta directa 200, sin herramientas y tres documentos locales (5277.3 ms); PubMed 200, herramienta externa completada con tres fuentes y cuatro vecinos locales (7373.8 ms). URLs de vecinos verificadas distintas de PubMed. Agente local también reiniciado.

Limitación: cercanía no garantiza relevancia clínica, evidencia causal ni diagnóstico; un corpus vacío o sin documentos de esa especie no puede ofrecer vecinos. El costo de embeddings de comparación queda incluido en la telemetría existente. No hay garantía de disponibilidad del proveedor.
