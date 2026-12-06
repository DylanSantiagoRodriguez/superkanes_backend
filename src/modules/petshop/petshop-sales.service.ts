import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Identity } from '../../auth/token.service';
import { Access } from '../../resources/resource-access.service';
import { PetshopVenta, PetshopVentaLinea } from './entities/petshop.entities';
import {
  checkVersion,
  dates,
  page,
  PetshopAccessService,
  petshopConflict,
} from './petshop-access.service';
import { PetshopCatalogService } from './petshop-catalog.service';
import { PetshopInventoryService } from './petshop-inventory.service';
import { CancelSaleDto, PetshopQueryDto, SaleDto } from './petshop.dto';
import { bogotaToday, totalAmount } from './petshop-money';

@Injectable()
export class PetshopSalesService {
  constructor(
    private readonly access: PetshopAccessService,
    private readonly catalog: PetshopCatalogService,
    private readonly inventory: PetshopInventoryService,
  ) {}
  async find(
    manager: EntityManager,
    a: Access,
    id: string,
    lock = false,
  ): Promise<PetshopVenta> {
    const rows: PetshopVenta[] = await manager.query(
      `SELECT * FROM vet.petshop_venta WHERE organizacion_id=$1 AND id=$2 ${lock ? 'FOR UPDATE' : ''}`,
      [a.organizationId, id],
    );
    if (!rows[0]) throw new NotFoundException('Venta no disponible');
    return rows[0];
  }
  async detail(manager: EntityManager, a: Access, sale: PetshopVenta) {
    const lineas: PetshopVentaLinea[] = await manager.query(
      'SELECT * FROM vet.petshop_venta_linea WHERE organizacion_id=$1 AND venta_id=$2 ORDER BY producto_id',
      [a.organizationId, sale.id],
    );
    return { data: { ...sale, lineas } };
  }
  create(identity: Identity, org: string, body: SaleDto, key: string) {
    if (
      new Set(body.lineas.map((l) => l.producto_id)).size !== body.lineas.length
    )
      throw new BadRequestException('Productos repetidos');
    return this.access.run(identity, org, async (manager, a) => {
      this.access.authorize(a, ['petshop.sale.create'], body.sede_id);
      return this.access.idempotent(
        manager,
        a,
        key,
        'venta.create',
        body,
        body.sede_id,
        async () => {
          await this.access.site(manager, a, body.sede_id);
          const lines = [] as {
            producto_id: string;
            nombre: string;
            sku: string;
            precio: string;
            cantidad: number;
          }[];
          for (const line of [...body.lineas].sort((x, y) =>
            x.producto_id.localeCompare(y.producto_id),
          )) {
            const product = await this.catalog.find(
              manager,
              a,
              line.producto_id,
              true,
            );
            if (!product.activo) petshopConflict('PRODUCT_INACTIVE');
            if (
              product.version !== line.version_producto ||
              product.precio !== line.precio
            )
              petshopConflict('PRODUCT_CHANGED');
            lines.push({
              producto_id: product.id,
              nombre: product.nombre,
              sku: product.sku,
              precio: product.precio,
              cantidad: line.cantidad,
            });
          }
          for (const line of lines) {
            const stock = await this.inventory.balance(
              manager,
              a,
              line.producto_id,
              body.sede_id,
            );
            if (stock.cantidad < line.cantidad)
              petshopConflict('STOCK_INSUFFICIENT');
          }
          const total = totalAmount(lines);
          const rows: PetshopVenta[] = await manager.query(
            'INSERT INTO vet.petshop_venta(organizacion_id,sede_id,total,creado_por) VALUES($1,$2,$3,$4) RETURNING *',
            [org, body.sede_id, total, a.userId],
          );
          for (const line of lines) {
            await manager.query(
              'INSERT INTO vet.petshop_venta_linea(organizacion_id,venta_id,producto_id,nombre,sku,cantidad,precio,subtotal) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
              [
                org,
                rows[0].id,
                line.producto_id,
                line.nombre,
                line.sku,
                line.cantidad,
                line.precio,
                (BigInt(line.precio) * BigInt(line.cantidad)).toString(),
              ],
            );
            await this.inventory.movement(manager, a, {
              ...line,
              sede_id: body.sede_id,
              tipo: 'venta',
              cantidad: -line.cantidad,
              motivo: 'Venta de mostrador',
              fecha: bogotaToday(),
              venta_id: rows[0].id,
            });
          }
          return this.detail(manager, a, rows[0]);
        },
      );
    });
  }
  get(identity: Identity, org: string, id: string) {
    return this.access.run(identity, org, async (manager, a) => {
      const sale = await this.find(manager, a, id);
      const codes = ['petshop.sale.read', 'petshop.sale.cancel'] as const;
      const read = codes.some((code) => {
        const s = a.permissions.get(code);
        return s?.has(null) || s?.has(sale.sede_id);
      });
      if (!read) {
        this.access.authorize(a, ['petshop.sale.create'], sale.sede_id);
        if (sale.creado_por !== a.userId)
          throw new ForbiddenException('Venta de otro operador');
      }
      return this.detail(manager, a, sale);
    });
  }
  list(identity: Identity, org: string, q: PetshopQueryDto) {
    const range = dates(q);
    return this.access.run(identity, org, async (manager, a) => {
      const params: unknown[] = [org];
      const scope = this.access.sql(
        a,
        ['petshop.sale.read', 'petshop.sale.cancel'],
        params,
        'v.sede_id',
        q.sede_id,
      );
      params.push(
        q.estado ?? null,
        range.desde ?? null,
        range.hasta ?? null,
        q.limit + 1,
        q.offset,
      );
      const n = params.length;
      const rows: PetshopVenta[] = await manager.query(
        `SELECT v.*,s.nombre AS sede_nombre FROM vet.petshop_venta v JOIN vet.sede s ON s.organizacion_id=v.organizacion_id AND s.id=v.sede_id WHERE v.organizacion_id=$1 AND ${scope} AND ($${n - 4}::text IS NULL OR v.estado=$${n - 4}) AND ($${n - 3}::date IS NULL OR v.creado_en >= ($${n - 3}::date::timestamp AT TIME ZONE 'America/Bogota')) AND ($${n - 2}::date IS NULL OR v.creado_en < (($${n - 2}::date+1)::timestamp AT TIME ZONE 'America/Bogota')) ORDER BY v.creado_en DESC,v.id DESC LIMIT $${n - 1} OFFSET $${n}`,
        params,
      );
      return page(rows, q);
    });
  }
  cancel(
    identity: Identity,
    org: string,
    id: string,
    body: CancelSaleDto,
    key: string,
    version: string,
  ) {
    return this.access.run(identity, org, async (manager, a) => {
      // Read only to establish the permission scope; lock after idempotency to keep one lock order.
      const initial = await this.find(manager, a, id);
      this.access.authorize(a, ['petshop.sale.cancel'], initial.sede_id);
      return this.access.idempotent(
        manager,
        a,
        key,
        `venta.cancel:${id}`,
        { ...body, version },
        initial.sede_id,
        async () => {
          const sale = await this.find(manager, a, id, true);
          if (sale.estado === 'anulada') petshopConflict('SALE_VOIDED');
          checkVersion(sale.version, version);
          const {
            data: { lineas },
          } = await this.detail(manager, a, sale);
          // Product locks before stock locks match reception/sale order, including inactive products.
          for (const line of lineas)
            await this.catalog.find(manager, a, line.producto_id, true);
          for (const line of lineas) {
            const stock = await this.inventory.balance(
              manager,
              a,
              line.producto_id,
              sale.sede_id,
            );
            if (stock.cantidad + line.cantidad > 1000000000)
              throw new BadRequestException(
                'Reposición excede límite de saldo',
              );
            await this.inventory.movement(manager, a, {
              ...line,
              sede_id: sale.sede_id,
              tipo: 'anulacion',
              cantidad: line.cantidad,
              motivo: body.motivo,
              fecha: bogotaToday(),
              venta_id: sale.id,
            });
          }
          const rows: PetshopVenta[] = await manager.query(
            "WITH updated AS (UPDATE vet.petshop_venta SET estado='anulada',anulada_en=now(),anulada_por=$3,motivo_anulacion=$4 WHERE organizacion_id=$1 AND id=$2 RETURNING *) SELECT * FROM updated",
            [org, id, a.userId, body.motivo],
          );
          return this.detail(manager, a, rows[0]);
        },
      );
    });
  }
}
