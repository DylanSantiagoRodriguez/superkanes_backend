import { Injectable } from '@nestjs/common';
import { Identity } from '../../auth/token.service';
import { dates, PetshopAccessService } from './petshop-access.service';
import { PetshopQueryDto } from './petshop.dto';
import { averageAmount } from './petshop-money';

@Injectable()
export class PetshopMetricsService {
  constructor(private readonly access: PetshopAccessService) {}
  get(identity: Identity, org: string, q: PetshopQueryDto) {
    const range = dates(q, true);
    return this.access.run(identity, org, async (manager, a) => {
      const params: unknown[] = [org];
      const scope = this.access.sql(
        a,
        ['petshop.metrics.read'],
        params,
        's.id',
        q.sede_id,
      );
      params.push(range.desde, range.hasta);
      const n = params.length;
      // One SQL snapshot prevents mismatched totals/top/stock during concurrent sales.
      const rows: {
        data: Record<string, unknown> & {
          importe: string;
          numero_ventas: string;
        };
      }[] = await manager.query(
        `
        WITH sedes AS MATERIALIZED (SELECT s.id,s.nombre,s.activa FROM vet.sede s WHERE s.organizacion_id=$1 AND ${scope}),
        ventas AS MATERIALIZED (
          SELECT v.*,s.nombre AS sede_nombre FROM vet.petshop_venta v JOIN sedes s ON s.id=v.sede_id
          WHERE v.organizacion_id=$1 AND v.estado='confirmada'
          AND v.creado_en>=($${n - 1}::date::timestamp AT TIME ZONE 'America/Bogota')
          AND v.creado_en<(($${n}::date+1)::timestamp AT TIME ZONE 'America/Bogota')
        ), top AS (
          SELECT l.producto_id,p.nombre,sum(l.cantidad) AS unidades
          FROM vet.petshop_venta_linea l JOIN ventas v ON v.id=l.venta_id AND v.organizacion_id=l.organizacion_id
          JOIN vet.petshop_producto p ON p.id=l.producto_id AND p.organizacion_id=l.organizacion_id
          GROUP BY l.producto_id,p.nombre ORDER BY sum(l.cantidad) DESC,l.producto_id LIMIT 10
        ), bajos AS MATERIALIZED (
          SELECT p.id AS producto_id,s.id AS sede_id,p.nombre,p.sku,p.precio,p.activo,p.version AS version_producto,
            s.nombre AS sede_nombre,coalesce(e.cantidad,0) AS cantidad,coalesce(e.umbral,0) AS umbral,coalesce(e.version,0) AS version
          FROM vet.petshop_producto p CROSS JOIN sedes s
          LEFT JOIN vet.petshop_existencia e ON e.organizacion_id=p.organizacion_id AND e.producto_id=p.id AND e.sede_id=s.id
          WHERE p.organizacion_id=$1 AND p.activo AND s.activa AND coalesce(e.cantidad,0)<=coalesce(e.umbral,0)
        )
        SELECT jsonb_build_object(
          'importe',(SELECT coalesce(sum(total),0)::text FROM ventas),
          'numero_ventas',(SELECT count(*)::text FROM ventas),
          'unidades',(SELECT coalesce(sum(l.cantidad),0)::text FROM vet.petshop_venta_linea l JOIN ventas v ON v.id=l.venta_id AND v.organizacion_id=l.organizacion_id),
          'top_productos',(SELECT coalesce(jsonb_agg(jsonb_build_object('producto_id',t.producto_id,'nombre',t.nombre,'unidades',t.unidades::text) ORDER BY t.unidades DESC,t.producto_id),'[]'::jsonb) FROM top t),
          'ventas_recientes',(SELECT coalesce(jsonb_agg(to_jsonb(v)||jsonb_build_object('total',v.total::text) ORDER BY v.creado_en DESC,v.id DESC),'[]'::jsonb) FROM (SELECT * FROM ventas ORDER BY creado_en DESC,id DESC LIMIT 10) v),
          'stock_bajo',(SELECT coalesce(jsonb_agg(to_jsonb(b)||jsonb_build_object('precio',b.precio::text) ORDER BY b.cantidad,b.producto_id,b.sede_id),'[]'::jsonb) FROM (SELECT * FROM bajos ORDER BY cantidad,producto_id,sede_id LIMIT 10) b),
          'total_stock_bajo',(SELECT count(*)::text FROM bajos)
        ) AS data`,
        params,
      );
      const data = rows[0].data;
      return {
        data: {
          ...data,
          ticket_promedio: averageAmount(data.importe, data.numero_ventas),
          ...range,
          moneda: 'COP',
          zona_horaria: 'America/Bogota',
        },
      };
    });
  }
}
