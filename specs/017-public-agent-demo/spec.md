# Página pública de prueba del agente

Autorización: el usuario solicita una página sin credenciales ni endpoints de la API de negocio, y autoriza expresamente publicarla en el despliegue Azure de prueba.

- Ruta `/probar-agente`, formulario propio y editor de documento, datos ficticios editables sin guardar. Ejemplo precargable y reinicio explícito de caso/chat.
- Sin login, refresh de sesión, lectura/escritura de pacientes ni llamadas a `/api/v1`. Contexto creado únicamente con campos y documento de la página. No persiste historias en servidor, navegador ni trazas externas.
- Chat anónimo mediante `/demo/chat` del servicio del agente, habilitado por variable explícita `CLINICAL_PUBLIC_DEMO_ENABLED=true` (desactivada por defecto). Conserva los límites de tamaño, validación de evidencia, alcance veterinario, límites de concurrencia y métricas por respuesta. Límite global de 20 peticiones/minuto para la demostración.
- Las rutas privadas mantienen autorización. La demo no recibe credenciales de Superkanes ni expone métricas de otras sesiones. La clave Azure permanece en servidor. No incorpora historias al índice público.
- Desplegar únicamente frontend/agente/configuración de demo sobre la VM de prueba existente. No restaurar volúmenes, migrar BD ni cambiar cuentas.
- Verificar modo deshabilitado, acceso público habilitado, aislamiento de rutas privadas, contexto de formulario/documento y respuesta real HTTPS sin tokens.

Ajuste solicitado: eliminar carga de ejemplo artificial. El dataset veterinario del agente ya está indexado y se consulta automáticamente; no se pide cargar casos ni documentos del corpus. Conservar ficha/documento como contexto opcional de la pregunta y reinicio de formulario. La demo mantiene cero lecturas/escrituras de API Nest.
