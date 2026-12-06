# Azure: copia de prueba

Grupo exclusivo: `rg-superkanes-test-20261204`. VM: `superkanes-test`, ARM64 `Standard_B2ps_v2` (2 vCPU/8 GiB), North Central US, disco Standard SSD de 64 GiB.

URL: https://superkanes-test-20261204.northcentralus.cloudapp.azure.com

Demo sin credenciales: https://superkanes-test-20261204.northcentralus.cloudapp.azure.com/probar-agente

La demo usa únicamente un formulario y documento temporales; no llama a `/api/v1` ni guarda pacientes. Consulta `/demo/chat` del agente. Está habilitada por `CLINICAL_PUBLIC_DEMO_ENABLED=true` en Compose; cambiar a `false` y recrear solo `clinical-assistant` deshabilita el acceso anónimo sin tocar la aplicación privada. Límite global en memoria: 20 solicitudes/minuto por proceso, además de 2 consultas concurrentes. No es una cuota mensual; el uso público consume tokens del proveedor configurado. Imagen frontend `tools-20261204` y agente `local-cases-20261204`; backend y volúmenes conservados.

Directorio remoto: `/opt/superkanes`. Docker Compose mantiene PostgreSQL, MinIO, backend, frontend, agente y Caddy. Solo 80/443 públicos; SSH limitado a la IP del operador al desplegar. Las imágenes se construyeron desde el workspace actual, incluyendo cambios locales aún sin commit. Node 24 para backend/frontend. No contiene credenciales en imágenes.

La restauración usa `pg_dump -Fc` y `pg_restore --exit-on-error`, con roles de propietario/aplicación separados. No ejecuta migraciones ni semillas. MinIO conserva archivos y versiones; se configura un nuevo usuario limitado para la aplicación. `.env` remoto tiene permisos 600 y contiene secretos de infraestructura nuevos y la configuración del proveedor Azure ya utilizada localmente. Las cuentas de la aplicación conservan las contraseñas de la copia local. El entorno es una instantánea; los cambios posteriores no se sincronizan.

Acceso de mantenimiento con la clave privada guardada fuera de Git en `~/.local/share/superkanes/azure-test-20261204/id_ed25519`:

```sh
ssh -i ~/.local/share/superkanes/azure-test-20261204/id_ed25519 azureuser@superkanes-test-20261204.northcentralus.cloudapp.azure.com
cd /opt/superkanes
sudo docker compose ps
```

Para suspender el cómputo sin borrar datos:

```sh
az vm deallocate -g rg-superkanes-test-20261204 -n superkanes-test
```

Disco e IP pueden seguir generando cargos al desasignar la VM. Para reactivar:

```sh
az vm start -g rg-superkanes-test-20261204 -n superkanes-test
```

Para eliminar definitivamente **solo esta copia de prueba y sus datos**, cuando ya no se necesite:

```sh
az group delete -n rg-superkanes-test-20261204
```

No usar este Compose sobre el volumen local ni ejecutar `down -v` para actualizar. Es un despliegue de demostración en un único servidor, sin alta disponibilidad ni respaldo programado. El informe de comprobaciones está en `specs/016-azure-test/evidence.md`.

El modelo puede elegir `buscar_casos_similares`, `consultar_documento` y `buscar_bibliografia_pubmed`, con máximo tres llamadas por respuesta. La actividad del chat muestra funciones realmente ejecutadas, resultados y duración. PubMed recibe especie y términos clínicos de un vocabulario cerrado; no recibe el borrador ni nombres. La consulta de documentos se limita a fuentes del dataset recuperadas en ese turno. Las preguntas sobre campos pueden responderse sin herramientas. Evidencias de esta actualización: `specs/018-clinical-tools/evidence.md`.

El chat publicado usa LangChain Core 1.9.0 (modelo y StructuredTool), con trazas externas desactivadas y telemetría local conservada. Evidencia: `specs/019-langchain-demo-form/evidence.md`. El cambio del formulario y sus lecturas de backend sigue pendiente de definir los registros autorizados.
