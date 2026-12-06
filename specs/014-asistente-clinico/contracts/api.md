# Contrato del agente
POST /clinical/consultations: {species: dog|cat, signs: string 10..2000, history?: string <=2000, duration?: string <=200, age?: string <=100}. Extra fields prohibidos. Respuesta estructurada con hasta 3 hipótesis, evidencias literales y fuentes; siempre advertencia. No patient_id, thread_id ni escritura clínica.
En modo superkanes: Authorization Bearer y X-Organization-Id UUID. Validar /auth/me y /resources/atencion_clinica/autor en URL fija por configuración, sin redirects. Error 401/403 no llama al modelo. Modo local solo loopback, indicado en UI.
POST /session: login nativo delegado al backend; devolver solamente accessToken y organizaciones, no refresh token. POST /session/logout: revocar sesión actual delegada. La UI guarda acceso únicamente en memoria y exige reingreso al expirar.
GET /healthz: vida del proceso y modo de acceso. GET /readyz: configuración e índice local sin consumo del modelo. GET /metrics: autenticado; solo agregados técnicos.
422 validación; 401/403 acceso; 429 límite local de trabajo concurrente; 503 proveedor/índice no disponible; 502 salida del modelo no válida. Errores sin trazas ni contenido. Cache-Control no-store.

La generación selecciona pares source_id/passage_id. El servidor inserta citas literales de esos pasajes; el modelo no redacta el campo quote público. Las comprobaciones de lenguaje son heurísticas y no constituyen validación diagnóstica.
