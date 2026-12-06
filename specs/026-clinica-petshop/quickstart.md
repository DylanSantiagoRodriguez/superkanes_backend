# Verificación local — 026

Desde backend usar Node 24 disponible:

```sh
export PATH="/Users/dylanrodriguez/.npm/_npx/387698761821791d/node_modules/node/bin:$PATH"
node --version
npm run build
npm run lint
npm test -- --runInBand
npm run test:e2e -- --runInBand
DB_HOST=127.0.0.1 POSTGRES_PORT=5432 npm run test:auth
DB_HOST=127.0.0.1 POSTGRES_PORT=5432 S3_ENABLED=true S3_ENDPOINT=http://127.0.0.1:9000 TEST_STORAGE=true TEST_PETSHOP_BROWSER=true TEST_BROWSER=true TEST_RELATION_BROWSER=true TEST_SIGNATURE_BROWSER=true TEST_CAPTURE_BROWSER=true TEST_FRONTEND_URL=http://127.0.0.1:5174 npm run test:crud
```

Frontend con el mismo PATH: `npm run build`, `npm run lint`; Vite en loopback 5174 y Chromium instalado. Solo fixtures sintéticos. Harness crea/migra/elimina BD temporal; no ejecutar migraciones/semillas sobre bases productivas ni imprimir .env. Si servicios faltan, registrar omisión, no afirmar aprobado.

Validar producto→entrada inicial/recepción→saldo→venta múltiple→detalle→anulación; concurrencia última unidad; replay después de respuesta perdida; rollback inyectado solo en BD temporal; stock no sobreescribible; RLS/FKs/sedes; nombre/precio históricos; métricas >25 ventas, límites Bogotá, anulaciones y ceros. UI con solo Petshop, clínica/mixta, móvil, borradores, renovación de sesión y cambio organizacional con respuesta tardía. Ejecutar regresiones clínicas/firmas/peluquería existentes.

Integración futura: base backend local inicial debe revisarse y reconciliarse separadamente con origin/main; comparar solo rango de incremento indicado en evidence/PR. Aplicar migración nueva mediante trabajo separado, luego backend, luego frontend y asignar permisos Petshop explícitos. No forma parte de este encargo integrar/publicar/desplegar. Recuperación: migración correctiva o respaldo coherente, no down que borre trazabilidad.
