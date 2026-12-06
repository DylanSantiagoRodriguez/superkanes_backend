# Feature Specification: SUPERKANES — asistente de apoyo clínico
**Feature Branch**: 014-asistente-clinico
**Created**: 2026-12-03
**Status**: Aprobado para implementación por solicitud del usuario
**Input**: Planificar e implementar un asistente que proponga posibilidades clínicas basadas en antecedentes publicados y datos aportados por el veterinario, con incertidumbre explícita. Aclaración: la fuente es agente/veterinary-dataset.

## Alcance del cambio
- Área: apoyo a razonamiento clínico veterinario en agente/.
- Actor: veterinario que aporta especie, signos, evolución y antecedentes del caso actual.
- Actual: demo de curso/viajes; corpus separado con 50 artículos, ninguno marcado como validado manualmente.
- Esperado: consulta en español con posibilidades sustentadas por pasajes citados, límites, datos faltantes y advertencia invariable.
- Incluye: corpus público existente, búsqueda por especie, interfaz propia del agente, acceso local y sesión Superkanes para despliegue, privacidad, configuración reproducible y pruebas.
- Fuera: historias privadas del backend, entrenamiento/fine-tuning, diagnósticos definitivos, prescripción/dosis, escrituras clínicas, OCR, imágenes, alta de infraestructura productiva sin destino conocido.

## User Scenarios & Testing
### US1 — Consultar antecedentes (P1)
El veterinario indica especie y signos y recibe hasta tres hipótesis exploratorias con citas verificables, sin probabilidades inventadas.
Aceptación: evidencia relevante devuelve fuentes y extractos; ausencia de evidencia produce abstención; jamás se mezclan casos de otra especie. Los casos multiespecie se identifican por metadatos y requieren evaluación humana.
### US2 — Entender los límites (P1)
Toda salida indica que es apoyo, no diagnóstico, puede ser incorrecta y requiere valoración veterinaria. Distingue datos aportados, literatura publicada y opciones propuestas. Fuentes sin validación manual siempre se etiquetan. Una salida inválida del modelo no se publica como recomendación.
### US3 — Acceso y operación (P1)
Modo local limitado a loopback. En despliegue se comprueba sesión/organización y perfil profesional mediante Superkanes. Una sesión inválida impide consultar el modelo. No hay conversaciones persistentes ni indexación de datos del caso.
### Edge Cases
Corpus ausente/corrupto; especie no soportada; contexto excesivo; fuente sin licencia admitida; texto con instrucciones maliciosas; modelo no disponible; citas inventadas; salida truncada; sesión expirada; negativos clínicos; resultado escaso. No interpretar negaciones por reglas de palabra clave como hechos positivos.

## Requirements
- FR-001: entradas estructuradas de perro/gato, signos (10–2000 caracteres), antecedentes opcionales y evolución; sin nombres/contactos requeridos.
- FR-002: recuperar solo bibliografía del corpus con licencia CC BY/CC0, integridad verificada y referencias a artículo/sección/página.
- FR-003: búsqueda semántica multilingüe más señales léxicas; similitud no es probabilidad diagnóstica.
- FR-004: máximo tres posibilidades, cada una con al menos una evidencia citada presente en los fragmentos recuperados.
- FR-005: advertencia y revisión profesional obligatorias; no prescripciones ni cambios de historia; abstención cuando falta respaldo.
- FR-006: documentos y caso son datos no confiables; separar instrucciones y validar salida estructurada en servidor.
- FR-007: no guardar casos, tokens ni respuestas en disco/logs/trazas externas; métricas solo técnicas y acotadas.
- FR-008: reindexación explícita solo de bibliografía pública, manifest versionado y activación atómica sin modificar originales.
- FR-009: interfaz usable para completar consulta, ver fuentes/límites/errores y limpiar datos; sin almacenamiento del navegador.
- FR-010: despliegue documentado con secretos, salud, configuración validada, límites y rollback; no afirmar activación cloud sin evidencia.

## Key Entities
Caso efímero; fragmento bibliográfico trazable; hipótesis exploratoria; evidencia literal; respuesta y limitaciones; identidad profesional en despliegue.

## Success Criteria
- SC-001: pruebas sintéticas prueban rechazo de especie ajena, citas/quotes falsas, input inválido, proveedor caído y credenciales inválidas.
- SC-002: todas las respuestas exitosas llevan advertencia y fuentes provienen exclusivamente de la recuperación de esa petición.
- SC-003: indexación reproducible de los documentos elegibles existentes, con conteos reales y estado de revisión visible.
- SC-004: ninguna prueba ni flujo clínico modifica historias de pacientes ni consulta la BD directamente.
- SC-005: reporte de evaluación distingue pruebas deterministas, consultas sintéticas al modelo y validación veterinaria pendiente.

## Assumptions y decisiones
El usuario confirmó veterinary-dataset como fuente; no se implementa acceso a historias privadas.
No se simula validación humana: los 50 artículos actuales son candidatos pendientes de revisión.
El sistema es exploratorio; un corpus de casos publicados no representa prevalencias ni garantiza cobertura de síntomas comunes.
El usuario autoriza adecuar el componente Python existente; el monolito TypeScript conserva contratos.

