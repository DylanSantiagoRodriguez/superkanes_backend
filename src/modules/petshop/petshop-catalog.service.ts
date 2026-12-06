import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Identity } from '../../auth/token.service';
import { Access } from '../../resources/resource-access.service';
import { PetshopProducto } from './entities/petshop.entities';
import {
  checkVersion,
  page,
  PetshopAccessService,
} from './petshop-access.service';
import { PetshopQueryDto, ProductDto, UpdateProductDto } from './petshop.dto';
import { PETSHOP_PERMISSIONS } from './petshop-permissions';
export function searchPattern(value: string) {
  return `%${value.replace(/[\\%_]/g, '\\$&')}%`;
}
@Injectable()
export class PetshopCatalogService {
  constructor(private readonly access: PetshopAccessService) {}
  async find(
    manager: EntityManager,
    a: Access,
    id: string,
    lock = false,
  ): Promise<PetshopProducto> {
    const rows: PetshopProducto[] = await manager.query(
      `SELECT * FROM vet.petshop_producto WHERE organizacion_id=$1 AND id=$2 ${lock ? 'FOR SHARE' : ''}`,
      [a.organizationId, id],
    );
    if (!rows[0]) throw new NotFoundException('Producto no disponible');
    return rows[0];
  }
  list(identity: Identity, org: string, q: PetshopQueryDto) {
    return this.access.run(identity, org, async (manager, a) => {
      this.access.authorize(a, PETSHOP_PERMISSIONS);
      const rows: PetshopProducto[] = await manager.query(
        `SELECT * FROM vet.petshop_producto WHERE organizacion_id=$1 AND ($2::boolean IS NULL OR activo=$2) AND (nombre ILIKE $3 OR sku ILIKE $3) ORDER BY nombre,id LIMIT $4 OFFSET $5`,
        [
          org,
          q.activo === undefined ? null : q.activo === 'true',
          searchPattern(q.search ?? ''),
          q.limit + 1,
          q.offset,
        ],
      );
      return page(rows, q);
    });
  }
  get(identity: Identity, org: string, id: string) {
    return this.access.run(identity, org, async (manager, a) => {
      this.access.authorize(a, PETSHOP_PERMISSIONS);
      return { data: await this.find(manager, a, id) };
    });
  }
  create(identity: Identity, org: string, body: ProductDto, key: string) {
    return this.access.run(identity, org, async (manager, a) => {
      this.access.authorize(a, ['petshop.product.manage']);
      return this.access.idempotent(
        manager,
        a,
        key,
        'producto.create',
        body,
        null,
        async () => {
          const rows: PetshopProducto[] = await manager.query(
            'INSERT INTO vet.petshop_producto(organizacion_id,nombre,sku,descripcion,precio,activo) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
            [
              org,
              body.nombre,
              body.sku,
              body.descripcion ?? null,
              body.precio,
              body.activo ?? true,
            ],
          );
          return { data: rows[0] };
        },
      );
    });
  }
  update(
    identity: Identity,
    org: string,
    id: string,
    body: UpdateProductDto,
    version: string,
  ) {
    if (!Object.keys(body).length)
      throw new BadRequestException('No hay cambios');
    return this.access.run(identity, org, async (manager, a) => {
      this.access.authorize(a, ['petshop.product.manage']);
      const rows: PetshopProducto[] = await manager.query(
        'SELECT * FROM vet.petshop_producto WHERE organizacion_id=$1 AND id=$2 FOR UPDATE',
        [org, id],
      );
      if (!rows[0]) throw new NotFoundException();
      checkVersion(rows[0].version, version);
      const current = rows[0];
      const updated: PetshopProducto[] = await manager.query(
        'WITH updated AS (UPDATE vet.petshop_producto SET nombre=$3,sku=$4,descripcion=$5,precio=$6,activo=$7 WHERE organizacion_id=$1 AND id=$2 RETURNING *) SELECT * FROM updated',
        [
          org,
          id,
          body.nombre ?? current.nombre,
          body.sku ?? current.sku,
          body.descripcion === undefined
            ? current.descripcion
            : body.descripcion,
          body.precio ?? current.precio,
          body.activo ?? current.activo,
        ],
      );
      return { data: updated[0] };
    });
  }
}
