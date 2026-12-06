import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { EntityManager } from 'typeorm';
import { Identity } from '../../auth/token.service';
import {
  Access,
  ResourceAccessService,
} from '../../resources/resource-access.service';
import { expectedVersion } from '../../resources/resource-validation';
import { PETSHOP_PERMISSIONS, PetshopPermission } from './petshop-permissions';
import { PetshopQueryDto } from './petshop.dto';
import { bogotaToday } from './petshop-money';

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, canonical(v)]),
    );
  return value;
}
export function petshopConflict(code: string): never {
  throw new ConflictException({
    code: `PETSHOP_${code}`,
    message: 'Revisa la operación Petshop',
  });
}
export function checkVersion(
  actual: number,
  header: string,
  allowZero = false,
): void {
  const expected =
    allowZero && (header === '0' || header === '"0"')
      ? 0
      : expectedVersion(header);
  if (actual !== expected)
    throw new HttpException('Versión desactualizada', 412);
}
export function page<T>(rows: T[], q: PetshopQueryDto) {
  return {
    data: rows.slice(0, q.limit),
    page: { next: rows.length > q.limit ? q.offset + q.limit : null },
  };
}
export function dates(q: PetshopQueryDto, defaults = false) {
  const today = bogotaToday();
  const desde = q.desde ?? (defaults ? `${today.slice(0, 7)}-01` : undefined);
  const hasta = q.hasta ?? (defaults ? today : undefined);
  if (desde && hasta && desde > hasta)
    throw new BadRequestException('Rango de fechas invertido');
  return { desde, hasta };
}

@Injectable()
export class PetshopAccessService {
  constructor(private readonly access: ResourceAccessService) {}
  run<T>(
    identity: Identity,
    org: string,
    operation: (manager: EntityManager, access: Access) => Promise<T>,
  ) {
    return this.access.run(identity, org, operation);
  }
  scope(a: Access, codes: readonly PetshopPermission[]): Set<string | null> {
    const scope = new Set<string | null>();
    for (const code of codes) {
      const grant = a.permissions.get(code);
      if (code === 'petshop.product.manage' && !grant?.has(null)) continue;
      for (const site of grant ?? []) scope.add(site);
    }
    if (!scope.size)
      throw new ForbiddenException('Permiso Petshop insuficiente');
    return scope;
  }
  authorize(a: Access, codes: readonly PetshopPermission[], site?: string) {
    const scope = this.scope(a, codes);
    if (site && !scope.has(null) && !scope.has(site))
      throw new ForbiddenException('Sede no autorizada');
    return scope;
  }
  sql(
    a: Access,
    codes: readonly PetshopPermission[],
    params: unknown[],
    column: string,
    site?: string,
  ): string {
    const scope = this.authorize(a, codes, site);
    if (site) {
      params.push(site);
      return `${column}=$${params.length}`;
    }
    if (scope.has(null)) return 'TRUE';
    params.push([...scope]);
    return `${column}=ANY($${params.length}::uuid[])`;
  }
  async site(manager: EntityManager, a: Access, id: string, active = true) {
    const rows: { id: string }[] = await manager.query(
      `SELECT id FROM vet.sede WHERE organizacion_id=$1 AND id=$2 ${active ? 'AND activa' : ''} FOR SHARE`,
      [a.organizationId, id],
    );
    if (!rows.length) throw new NotFoundException('Sede no disponible');
  }
  async context(identity: Identity, org: string) {
    return this.run(identity, org, async (manager, a) => {
      const permissions: Record<string, (string | null)[]> = {};
      const sites = new Set<string | null>();
      for (const code of PETSHOP_PERMISSIONS) {
        const grant = a.permissions.get(code);
        if (
          !grant?.size ||
          (code === 'petshop.product.manage' && !grant.has(null))
        )
          continue;
        permissions[code] = [...grant];
        for (const site of grant) sites.add(site);
      }
      const sedes: { id: string; nombre: string }[] = sites.size
        ? await manager.query(
            `SELECT id,nombre FROM vet.sede WHERE organizacion_id=$1 AND activa AND ($2::boolean OR id=ANY($3::uuid[])) ORDER BY nombre,id`,
            [
              org,
              sites.has(null),
              [...sites].filter((s): s is string => s !== null),
            ],
          )
        : [];
      return {
        data: {
          permissions,
          sedes,
          moneda: 'COP',
          zona_horaria: 'America/Bogota',
        },
      };
    });
  }
  async idempotent<T>(
    manager: EntityManager,
    a: Access,
    key: string,
    operation: string,
    body: unknown,
    site: string | null,
    execute: () => Promise<T>,
  ): Promise<T> {
    const hash = createHash('sha256')
      .update(JSON.stringify(canonical({ operation, body })))
      .digest('hex');
    await manager.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1,0))',
      [`petshop:${a.organizationId}:${a.userId}:${key}`],
    );
    const prior: { request_hash: string; operacion: string; respuesta: T }[] =
      await manager.query(
        'SELECT request_hash,operacion,respuesta FROM vet.petshop_operacion WHERE organizacion_id=$1 AND usuario_id=$2 AND clave=$3',
        [a.organizationId, a.userId, key],
      );
    if (prior[0]) {
      if (prior[0].request_hash !== hash || prior[0].operacion !== operation)
        petshopConflict('IDEMPOTENCY_CONFLICT');
      return prior[0].respuesta;
    }
    const response = await execute();
    await manager.query(
      'INSERT INTO vet.petshop_operacion(organizacion_id,usuario_id,clave,operacion,request_hash,sede_id,respuesta) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [a.organizationId, a.userId, key, operation, hash, site, response],
    );
    return response;
  }
}
