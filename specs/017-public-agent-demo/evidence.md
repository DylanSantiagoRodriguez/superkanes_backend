# Evidencia — 4 de diciembre de 2026 (America/Bogota)

## Página pública

Publicada en https://superkanes-test-20261204.northcentralus.cloudapp.azure.com/probar-agente

Formulario temporal, documento Tiptap, ejemplo/reinicio, chat con contexto sin guardar, fuentes, casos cercanos y costo/latencia. La ruta monta directamente PublicAgentDemo y no monta los efectos de autenticación de AuthenticatedApp. El adaptador público solo llama a `/clinical-agent/demo/chat`, omite credenciales y no resuelve referencias de pacientes. No utiliza almacenamiento de historias.

## Verificaciones

- Docker Node 24: build TypeScript/Vite correcto, oxlint 0 errores/advertencias, 5 pruebas del contexto pasan.
- Python: 46 pruebas clínicas pasan. Nuevas verificaciones: endpoint demo desactivado por defecto; habilitado sin upstream de autorización/negocio; rutas privadas aún requieren sesión; 20 consultas/minuto; límite de entrada; inicialización concurrente única del servicio.
- HTTPS real sin Authorization ni cookies: página 200, chat reconoce Nala y combina estornudos del formulario con vómitos del documento. Cabeceras de costo y latencia disponibles.
- `/clinical/chat`, `/metrics` y `/api/v1/resources/mascota` sin credenciales siguen devolviendo 401.
- Navegador integrado: abrió página directamente sin login, escribió nombre «Nala PRUEBA», estornudos en formulario y vómitos/peso en documento. Chat devolvió ambos orígenes y nombre correcto, con costo USD 0.001399 y latencia 4.3 s. Inspección visual del drawer completada; pestaña entregada al usuario.

## Despliegue y arranque

Frontend `superkanes-frontend:public-20261204`; agente `superkanes-clinical:public-20261204-2`. Se recrearon únicamente frontend/agente en la VM de prueba. Backend, cuentas y volúmenes no se restauraron ni migraron. Copia de Compose anterior en `/opt/superkanes/compose.before-public.yaml`.

La primera llamada durante el despliegue encontró un conflicto de inicialización de Chroma (RustBindingsAPI sin bindings). Corrección: healthcheck y consultas comparten get_service, inicializado bajo lock y cache; ya no se abren clientes independientes desde readiness. Prueba de regresión concurrente incluida. Nueva imagen incremental construida sobre la imagen pública con el app.py actualizado, conservando dependencias. Repetición tras recreación, con readiness y consulta concurrentes: ambos 200, respuesta correcta y rutas privadas 401.

Habilitado también localmente en el proceso del agente mediante CLINICAL_PUBLIC_DEMO_ENABLED=true. Para deshabilitar la demo remota cambiar esa variable a false y recrear solo clinical-assistant. El límite es por proceso y se reinicia con él; no representa una cuota mensual ni elimina el costo de uso de Azure OpenAI. No se afirma defensa absoluta frente a prompt injection ni validación clínica de todas las respuestas.

### Dataset automático, sin carga de ejemplos
- Retirado botón y lógica de «Cargar caso de ejemplo»; se explica consulta automática al dataset y se conserva limpiar ficha/chat. No se añaden llamadas a Nest ni cambia el agente.
- Node 24: build y lint correctos (0 errores). Consulta real anónima con contexto vacío: HTTP 200, 3 casos del corpus recuperados y 2 fuentes citadas, sin cargar historias.
- Frontend `public-dataset-20261204` publicado en la misma URL. API/BD/agente permanecen en sus versiones existentes.
