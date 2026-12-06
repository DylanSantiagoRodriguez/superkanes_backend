import { BadRequestException, Injectable } from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Identity } from '../../auth/token.service';
import { Access } from '../../resources/resource-access.service';
import {
  checkVersion,
  dates,
  page,
  PetshopAccessService,
  petshopConflict,
} from './petshop-access.service';
import {
  PetshopCatalogService,
  searchPattern,
} from './petshop-catalog.service';
import {
  AdjustmentDto,
  PetshopQueryDto,
  ReceiptDto,
  ThresholdDto,
} from './petshop.dto';
import {
  PetshopExistencia,
  PetshopMovimiento,
} from './entities/petshop.entities';
import { bogotaToday } from './petshop-money';
import { PetshopPermission } from './petshop-permissions';

@Injectable()
export class PetshopInventoryService {
  constructor(
    private readonly access: PetshopAccessService,
    private readonly catalog: PetshopCatalogService,
  ) {}
  async balance(
    manager: EntityManager,
    a: Access,
    product: string,
    site: string,
  ): Promise<PetshopExistencia> {
    await manager.query(
      'INSERT INTO vet.petshop_existencia(organizacion_id,producto_id,sede_id) VALUES($1,$2,$3) ON CONFLICT(organizacion_id,producto_id,sede_id) DO NOTHING',
      [a.organizationId, product, site],
    );
    const rows: PetshopExistencia[] = await manager.query(
      'SELECT * FROM vet.petshop_existencia WHERE organizacion_id=$1 AND producto_id=$2 AND sede_id=$3 FOR UPDATE',
      [a.organizationId, product, site],
    );
    return rows[0];
  }
  async movement(
    manager: EntityManager,
    a: Access,
    body: {
      producto_id: string;
      sede_id: string;
      tipo: string;
      cantidad: number;
      nombre: string;
      sku: string;
      motivo: string;
      fecha: string;
      costo_unitario?: string;
      venta_id?: string;
    },
  ) {
    const rows: PetshopMovimiento[] = await manager.query(
      `INSERT INTO vet.petshop_movimiento(organizacion_id,producto_id,sede_id,tipo,cantidad,nombre,sku,motivo,fecha,costo_unitario,venta_id,creado_por) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [
        a.organizationId,
        body.producto_id,
        body.sede_id,
        body.tipo,
        body.cantidad,
        body.nombre,
        body.sku,
        body.motivo,
        body.fecha,
        body.costo_unitario ?? null,
        body.venta_id ?? null,
        a.userId,
      ],
    );
    return rows[0];
  }
  receive(identity: Identity, org: string, body: ReceiptDto, key: string) {
    return this.change(identity, org, body, key, true);
  }
  adjust(identity: Identity, org: string, body: AdjustmentDto, key: string) {
    return this.change(identity, org, body, key, false);
  }
  private change(
    identity: Identity,
    org: string,
    body: ReceiptDto | AdjustmentDto,
    key: string,
    receipt: boolean,
  ) {
    return this.access.run(identity, org, async (manager, a) => {
      this.access.authorize(
        a,
        [receipt ? 'petshop.receipt.create' : 'petshop.stock.adjust'],
        body.sede_id,
      );
      return this.access.idempotent(
        manager,
        a,
        key,
        receipt ? 'entrada.create' : 'ajuste.create',
        body,
        body.sede_id,
        async () => {
          await this.access.site(manager, a, body.sede_id);
          const product = await this.catalog.find(
            manager,
            a,
            body.producto_id,
            true,
          );
          if (receipt && !product.activo) petshopConflict('PRODUCT_INACTIVE');
          if (!body.cantidad) throw new BadRequestException('Ajuste cero');
          const inbound = receipt ? (body as ReceiptDto) : undefined;
          if (inbound && inbound.fecha > bogotaToday())
            throw new BadRequestException('Fecha futura');
          const stock = await this.balance(
            manager,
            a,
            body.producto_id,
            body.sede_id,
          );
          if (stock.cantidad + body.cantidad < 0)
            petshopConflict('STOCK_INSUFFICIENT');
          if (stock.cantidad + body.cantidad > 1000000000)
            throw new BadRequestException('Saldo excede límite');
          return {
            data: await this.movement(manager, a, {
              ...body,
              tipo: inbound?.origen ?? 'ajuste',
              nombre: product.nombre,
              sku: product.sku,
              fecha: inbound?.fecha ?? bogotaToday(),
              costo_unitario: inbound?.costo_unitario,
            }),
          };
        },
      );
    });
  }
  threshold(
    identity: Identity,
    org: string,
    site: string,
    product: string,
    body: ThresholdDto,
    version: string,
  ) {
    return this.access.run(identity, org, async (manager, a) => {
      this.access.authorize(a, ['petshop.stock.adjust'], site);
      await this.access.site(manager, a, site);
      await this.catalog.find(manager, a, product, true);
      const rows: PetshopExistencia[] = await manager.query(
        'SELECT * FROM vet.petshop_existencia WHERE organizacion_id=$1 AND producto_id=$2 AND sede_id=$3 FOR UPDATE',
        [org, product, site],
      );
      checkVersion(rows[0]?.version ?? 0, version, true);
      if (!rows[0]) {
        const created: PetshopExistencia[] = await manager.query(
          'INSERT INTO vet.petshop_existencia(organizacion_id,producto_id,sede_id,umbral) VALUES($1,$2,$3,$4) ON CONFLICT(organizacion_id,producto_id,sede_id) DO NOTHING RETURNING *',
          [org, product, site, body.umbral],
        );
        if (!created[0]) checkVersion(1, version, true);
        return { data: created[0] };
      }
      const updated: PetshopExistencia[] = await manager.query(
        'WITH updated AS (UPDATE vet.petshop_existencia SET umbral=$4 WHERE organizacion_id=$1 AND producto_id=$2 AND sede_id=$3 RETURNING *) SELECT * FROM updated',
        [org, product, site, body.umbral],
      );
      return { data: updated[0] };
    });
  }
  list(identity: Identity, org: string, q: PetshopQueryDto) {
    return this.access.run(identity, org, async (manager, a) => {
      const params: unknown[] = [org];
      const scope = this.access.sql(
        a,
        [
          'petshop.inventory.read',
          'petshop.sale.create',
          'petshop.stock.adjust',
        ],
        params,
        's.id',
        q.sede_id,
      );
      params.push(
        searchPattern(q.search ?? ''),
        q.producto_id ?? null,
        q.activo !== 'false',
        q.bajo === 'true',
        q.limit + 1,
        q.offset,
      );
      const n = params.length;
      const rows: Record<string, unknown>[] = await manager.query(
        `SELECT p.id AS producto_id,s.id AS sede_id,p.nombre,p.sku,p.precio,p.activo,p.version AS version_producto,s.nombre AS sede_nombre,coalesce(e.cantidad,0) AS cantidad,coalesce(e.umbral,0) AS umbral,coalesce(e.version,0) AS version
        FROM vet.petshop_producto p JOIN vet.sede s ON s.organizacion_id=p.organizacion_id AND s.activa
        LEFT JOIN vet.petshop_existencia e ON e.organizacion_id=p.organizacion_id AND e.producto_id=p.id AND e.sede_id=s.id
        WHERE p.organizacion_id=$1 AND ${scope} AND (p.nombre ILIKE $${n - 5} OR p.sku ILIKE $${n - 5}) AND ($${n - 4}::uuid IS NULL OR p.id=$${n - 4}) AND p.activo=$${n - 3} AND (NOT $${n - 2}::boolean OR coalesce(e.cantidad,0)<=coalesce(e.umbral,0)) ORDER BY p.nombre,p.id,s.id LIMIT $${n - 1} OFFSET $${n}`,
        params,
      );
      return page(rows, q);
    });
  }
  movements(
    identity: Identity,
    org: string,
    q: PetshopQueryDto,
    receipts = false,
  ) {
    const range = dates(q);
    return this.access.run(identity, org, async (manager, a) => {
      const permissions: PetshopPermission[] = receipts
        ? ['petshop.inventory.read', 'petshop.receipt.create']
        : ['petshop.inventory.read'];
      const params: unknown[] = [org];
      const scope = this.access.sql(
        a,
        permissions,
        params,
        'm.sede_id',
        q.sede_id,
      );
      params.push(
        q.producto_id ?? null,
        q.tipo ?? null,
        range.desde ?? null,
        range.hasta ?? null,
        searchPattern(q.search ?? ''),
        q.limit + 1,
        q.offset,
      );
      const n = params.length;
      const rows: PetshopMovimiento[] = await manager.query(
        `SELECT m.* FROM vet.petshop_movimiento m WHERE m.organizacion_id=$1 AND ${scope} ${receipts ? "AND m.tipo IN ('inicial','entrada')" : ''} AND ($${n - 6}::uuid IS NULL OR m.producto_id=$${n - 6}) AND ($${n - 5}::text IS NULL OR m.tipo=$${n - 5}) AND ($${n - 4}::date IS NULL OR m.fecha >= $${n - 4}) AND ($${n - 3}::date IS NULL OR m.fecha <= $${n - 3}) AND (m.nombre ILIKE $${n - 2} OR m.sku ILIKE $${n - 2}) ORDER BY m.creado_en DESC,m.id DESC LIMIT $${n - 1} OFFSET $${n}`,
        params,
      );
      return page(rows, q);
    });
  }
}
