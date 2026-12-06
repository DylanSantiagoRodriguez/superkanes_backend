# Validación
Desde agente/: crear entorno Python e instalar requirements-dev.txt. Consultar clinical/README.md para configurar, indexar y arrancar.
Ejecutar pytest -o addopts= tests/clinical y regresión pytest -o addopts= tests.
Indexar corpus público con python -m clinical.ingest. Consultar /readyz y enviar caso sintético de perro con vómito/fiebre; esperar citas reales o abstención, nunca garantía diagnóstica.
Probar perro vs gato, caso ajeno al corpus, documentos maliciosos, fuentes inventadas, credenciales inválidas y proveedor caído con fixtures. No usar pacientes reales.
Los resultados sintéticos no sustituyen revisión veterinaria ni verifican infraestructura productiva.
