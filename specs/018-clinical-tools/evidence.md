# Evidencia — 2026-12-04

## Implementación

Tres funciones de solo lectura elegidas por el modelo, registradas en agente/clinical/tools.py e integradas en chat.py. Interfaz con actividad por respuesta, origen de fuentes y casos locales separados. Especificación del incremento en spec.md. No se modificaron datos, migraciones ni endpoints de negocio Nest.

## Pruebas locales

- `/tmp/superkanes-agent-014-venv/bin/python -m pytest tests/clinical -q`: 58 pruebas aprobadas, desde agente.
- Build frontend mediante Docker (Node 24): correcto; lint sin errores ni advertencias; 5 pruebas de contexto aprobadas.
- Pruebas reales del modelo: nombre del paciente respondió con contexto sin herramientas; búsqueda del dataset seguida de consulta de documento completadas; PubMed recuperó tres resúmenes.
- Cobertura específica: argumentos no permitidos, URLs y rutas arbitrarias, herramientas desconocidas, PII en términos externos, XML con entidades, artículos sin resumen, errores HTTP, máximo tres llamadas, deduplicación y ausencia de recuperación previa para respuestas directas.

## Despliegue y comprobación pública

Imágenes frontend y agente tools-20261204. Actualización solo de clinical-assistant y frontend con `docker compose up -d --no-deps --no-build clinical-assistant frontend`. Backend, base de datos y almacenamiento conservados.

POST anónimo a /clinical-agent/demo/chat:
- Dataset: buscar_casos_similares (4 resultados, 824.6 ms), consultar_documento (1 resultado, 0.9 ms). Fuente del dataset devuelta; latencia total 10627.1 ms; costo estimado USD 0.003086.
- PubMed: buscar_bibliografia_pubmed (3 resultados, 693.9 ms). Fuentes PMID 25813851, 7879359, 38056479; latencia total 5318.3 ms; costo estimado USD 0.001627.
- /api/v1/resources/mascota y /clinical-agent/metrics: 401 sin credenciales.

Navegador en /probar-agente: consulta real de dataset y documento mostró «Herramientas ejecutadas», 4 y 1 resultados respectivamente, fuentes, casos cercanos, costo y latencia. No requirió formulario, carga de casos ni login.

## Limitaciones

La selección de herramientas depende del modelo. PubMed tiene un vocabulario clínico cerrado y devuelve hasta tres resúmenes; una búsqueda puede no encontrar evidencia. Se añadió instrucción para simplificar términos si no hay resultados y queda presupuesto. Esto no garantiza calidad clínica ni inmunidad a inyección; se preservan validaciones de fuentes y límites de ejecución. Las fuentes aún requieren revisión veterinaria. Los costos son estimaciones según tarifas configuradas.
