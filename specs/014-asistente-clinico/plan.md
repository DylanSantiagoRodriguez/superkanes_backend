# Implementation Plan: SUPERKANES — asistente clínico bibliográfico
**Branch**: 014-asistente-clinico | **Date**: 2026-12-03 | **Spec**: [spec.md](spec.md)

## Summary
Adaptar agente/ con una aplicación clínica separada de las rutas del curso. Usar corpus público existente, recuperación híbrida Chroma/lexical y Azure OpenAI; respuesta estructurada con citas y advertencia fija. Estado clínico limitado a cada petición. Ningún acceso a historias privadas.

## Technical Context
Python 3.11+ del agente, dependencias existentes FastAPI/Pydantic/httpx/OpenAI/Chroma. No agregar frameworks. Node 24 permanece para backend/frontend, cuyo código no cambia. clinical/ contiene configuración, corpus, recuperación, generación, autorización, API, UI y evaluación. Dockerfile.superkanes y compose.superkanes.yaml empaquetan únicamente esa aplicación.

## Constitution Check
Antes/después del diseño: excepción Python acotada incorporada en constitución 2.2.0 según solicitud explícita. No DB, migraciones ni escrituras; Idempotency-Key/If-Match no aplican a inferencia efímera. Sesión profesional de backend usada solo para autenticación en modo cloud. Local restringido a loopback. Documentos originales inalterados. Pruebas sintéticas; validación clínica humana pendiente.

## Project Structure
agente/clinical/{config,schemas,corpus,retrieval,service,auth,app,ingest,evaluate}.py
agente/clinical/static/ — interfaz española sin persistencia de caso/credenciales.
agente/tests/clinical/ — pruebas de contrato, autorización, integridad, abstención y privacidad.
agente/infra/ — arranque/despliegue clínico independiente.

## Contratos y datos afectados
POST /clinical/consultations; GET /healthz y /readyz; sesión transitoria contra autenticación existente, sin almacenamiento propio. Ver contracts/api.md. No cambiar API NestJS ni esquema de BD. Fuente pública y respuesta estructurada con evidencia literal.

## Verificación
Entorno temporal Python, pytest tests/clinical y regresión tests. Indexar 50 registros existentes con hashes comprobados, ejecutar evaluación sintética local y prueba del proveedor si credenciales existentes permiten. Verificar bash y compose cuando Docker esté disponible. Registrar resultados reales y fallos en evidence.md. Nunca inferir que un deployment existe por tener su script.

## Complexity Tracking
Sin memoria conversacional: elimina retención de casos y dependencia de Postgres/SQLite en el flujo clínico. Sin Key Vault/App Insights obligatorios; secretos de plataforma y métricas técnicas bastan para este incremento. LangSmith desactivado para contenido clínico. Chroma persiste exclusivamente bibliografía y no contiene casos aportados.
