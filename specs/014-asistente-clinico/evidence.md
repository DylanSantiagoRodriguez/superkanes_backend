# Evidencia 014 — 2026-12-03 (America/Bogota)

## Alcance ejecutado

Fuente confirmada por el usuario: `agente/veterinary-dataset`. Se implementó el asistente en `agente/clinical`, sin consultar historias privadas ni modificar backend/frontend de dominio. Plan, investigación, contratos y tareas acompañan esta evidencia. Constitución 2.2.0 incorpora la excepción acotada del componente Python existente. No se añadieron dependencias al proyecto.

El índice independiente recupera bibliografía por especie y similitud, combina ranking semántico/léxico y entrega fuentes. El modelo selecciona identificadores de pasajes; el servidor inserta las citas literales. Formato estructurado estricto, advertencia fija, información faltante y abstención. Los controles automáticos son parciales y no validan la pertinencia clínica de una hipótesis.

## Comandos y resultados

Comandos Python ejecutados desde `agente` con `/tmp/superkanes-agent-014-venv/bin/python` (Python 3.13.15); imagen verificada con Python 3.11.

| Comando / comprobación | Resultado |
| --- | --- |
| `python -m pip install -r requirements-dev.txt` | Instalación del entorno temporal con dependencias existentes; acceso de red autorizado tras fallo DNS del sandbox. |
| `python -m pytest -o addopts= tests` antes de cambios | 124 pruebas aprobadas. Servicios de prueba solo locales/sintéticos. |
| `python -m pytest -o addopts= tests` final | **156 aprobadas en 20,50 s**, incluidas 32 pruebas clínicas. |
| `python -m clinical.ingest` | **50 artículos, 2.363 fragmentos, 1.536 dimensiones**, versión `a7bd4e6b65f7c040`; 631.628 tokens de embeddings reportados. Hashes y licencias verificados. Cero artículos revisados manualmente. |
| `python -m clinical.evaluate --live --output clinical/evaluation.json` | Seis escenarios sintéticos completados, sin errores técnicos. Dos con sugerencias y cuatro con abstención. Advertencia fija y citas literales válidas en todas las salidas aplicables. |
| `docker build -f Dockerfile.superkanes -t superkanes-clinical:014 .` | Imagen final construida. Advertencia heurística de Docker sobre el nombre `CLINICAL_AUTH_MODE`; su valor es un modo, no una credencial. |
| `docker run --rm --network none -e CLINICAL_AUTH_MODE=local superkanes-clinical:014 python -c …` | Índice cargado en Linux/Python 3.11; usuario 10001; ausencia de archivos `.env*` en el directorio de aplicación verificada. Sin red ni credenciales. |
| `bash -n infra/deploy-superkanes.sh` | Sintaxis válida; script cloud no ejecutado. |
| `python -m compileall -q clinical` | Sin errores de sintaxis Python. |
| Lectura de Compose con PyYAML | Estructura parseable. |
| `git diff --check` en backend | Sin errores de espacios. |
| `python -m clinical.run` | Servidor local iniciado en `127.0.0.1:8001`; proceso anterior reemplazado para cargar la versión final. |

Las pruebas cubren validación de entradas/salidas, citas inexistentes, texto fuera de alcance, abstención, inyección de instrucciones, rechazo de clientes remotos en modo local, comprobación de perfil en cada consulta autenticada, ausencia de contenido clínico en logs, errores sanitizados, ingesta incompleta/reanudación y recuperación filtrada por especie. La autorización del backend se probó con dobles HTTP; no demuestra conectividad con un despliegue real.

## Evaluación con Azure

Reporte conservado en `agente/clinical/evaluation.json`. Casos: vómito/fiebre (2 hipótesis), respiración en gato (abstención), gestación/anemia (3 hipótesis), fuera de dominio (abstención), intento de inyección (abstención), negación de síntomas (abstención). El rechazo de una propuesta fuera de alcance devuelve abstención y descarta las hipótesis; no significa ausencia de enfermedad.

Las ejecuciones preliminares revelaron citas parafraseadas, formato inconsistente y falsos positivos del control de afirmaciones definitivas. Se corrigieron mediante selección de pasajes, JSON Schema estricto y separación de advertencias y afirmaciones. Se añadió regresión para descartar propuestas fuera de alcance sin mostrarlas. La última ejecución registró 20.230 tokens de entrada y 4.256 de salida, costo estimado USD 0,013522 según tarifas configuradas (no factura), p50 4,386 s y p95 9,382 s. Son medidas de seis casos, no un benchmark clínico ni una garantía futura.

## Límites y trabajo pendiente

- T09: los 50 artículos están pendientes de revisión veterinaria. No se midieron sensibilidad, especificidad, diagnóstico diferencial correcto ni calidad clínica de inferencias. No habilitado como sistema clínicamente validado.
- T10: configuración Docker/Compose/Azure preparada, sin despliegue cloud; falta destino concreto y verificación de identidad, recursos, retención del proveedor y acceso real. No hubo migraciones, semillas ni cambios de producción.
- T11: el acceso del navegador a localhost fue denegado por la autorización de origen. Se respetó la denegación: no se utilizó otro mecanismo de navegación. Pendientes revisión visual y recorrido de sesión contra backend real. Las rutas/contratos se verificaron mediante pruebas automatizadas.
- El caso se mantiene efímero en la aplicación, pero se transmite al proveedor Azure para embeddings/generación. La retención del proveedor es independiente. LangSmith no participa en el flujo clínico.
- Corpus pequeño de casos publicados: no representa frecuencias de enfermedades. Los parámetros de recuperación son iniciales; falta evaluación clínica de cobertura y ajuste.
- Host Node 26; no se ejecutaron cambios ni suites Node. Backend/frontend conservan requisito Node 24.
- Frontend Git limpio. Backend: constitución y nuevo `specs/014-asistente-clinico`; se preservó `specs/013-extractor-bibliografia` preexistente. Raíz y `agente` sin repositorio Git propio detectado; no se añadieron repositorios hijos ni se realizaron commits.

La auditoría anterior del Drive permanece en `agente/evidence.md`: su cobertura fue parcial (videos y formularios inaccesibles). Este incremento no convierte esa auditoría en una revisión íntegra de los archivos no accesibles.
