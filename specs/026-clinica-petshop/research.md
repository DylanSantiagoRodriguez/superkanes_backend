# Investigación — 026

## Hechos comprobados

Investigación de solo lectura por tres agentes solicitada por speckit-plan: persistencia/permisos, frontend y harness. No realizaron cambios ni pruebas.

- `ResourceAccessService.run` fija contexto y permisos dentro de una transacción; los repositorios globales perderían esa garantía.
- `api.idempotency` vence a 24h y CRUD reutiliza claves expiradas. No satisface replay comercial permanente.
- `vet.auditar_cambio` requiere `id` UUID. `vet.actualizar_metadata` requiere campos de metadata completos y aumenta versión en cada update.
- Petshop debe quedarse fuera del catálogo CRUD de 47 recursos. La administración de roles usa `vet.permiso` y permisos efectivos, por lo que admite códigos explícitos nuevos sin arquitectura adicional.
- Workspace remonta por organización; renovar token reconstruye API sin remontar UI. Guard compartido bloquea y muestra mensaje, no descarta automáticamente.
- Sedes hoy está en Catálogos; debe quedar también en configuración común sin conceder catálogos clínicos a Petshop.
- Harness CRUD migra una BD efímera y corre HTTP con rol limitado. DB_HOST debe fijarse a loopback antes de cargar migration-data-source. Servicios locales PostgreSQL/MinIO/Vite/Chromium observados; disponibilidad funcional pendiente de pruebas.

## Decisiones

1. **Módulo específico** con TypeORM y SQL parametrizado usando manager transaccional. Alternativa CRUD rechazada: permitiría operaciones incompatibles con historial/stock.
2. **Idempotencia permanente** en tabla propia con org/usuario/clave, operación, hash y resultado. Advisory lock transaccional; permisos revalidados antes del replay. No cambiar la semántica clínica existente.
3. **Stock proyectado por trigger de movimientos**: producto/sede único, delta atómico con límites, sin UPDATE de cantidad concedido a la API. Función privilegiada con search_path fijo, comparación de org con contexto y execute público revocado. Alternativa sumar ledger en cada venta rechazada por bloqueo/consulta más complejos. Productos y saldos se bloquean en orden determinista.
4. **Snapshots inmutables** en movimientos/líneas; entrada representada por movimiento entrada/inicial. Venta solo confirmada/anulada. Restricciones compuestas y compensatorio único por venta/producto/tipo.
5. **Dinero entero**: cadena JSON, BigInt, numeric(16,0), precio/costo hasta 12 dígitos. Evitar Number, pues total permitido supera MAX_SAFE_INTEGER. Cero costo/precio admitido; promedio half-up; sin impuestos calculados.
6. **Permisos por acción** devueltos por context, sedes filtradas por acción. Administración de catálogo requiere scope organizacional; los demás permisos pueden ser por sede. Sin permisos clínicos implícitos ni concesiones automáticas.
7. **Frontend específico** con componentes existentes, guard compartido y callback de respuesta vigente. Snapshot de payload+clave para reintento incierto; bloquear edición hasta resolverlo. Sin persistencia de carrito en localStorage.
8. **Verificación** sobre BD efímera: inyectar fallo con trigger temporal solo en pruebas, no agregar rutas de fallo. Playwright pierde respuesta después de route.fetch real. No usar test:integration sobre BD de trabajo: cubrir RLS/contexto en harness temporal.

## Incertidumbre restante

No quedan decisiones de negocio ni elección de tecnología abiertas. Rendimiento y regresiones se evalúan mediante las pruebas especificadas, sin promesas de capacidad no medidas.
