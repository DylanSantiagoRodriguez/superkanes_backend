import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity({ name: 'petshop_producto', schema: 'vet', synchronize: false })
export class PetshopProducto {
  @PrimaryColumn({ type: 'uuid', nullable: false }) id!: string;
  @Column({ type: 'uuid', nullable: false }) organizacion_id!: string;
  @Column({ type: 'varchar', nullable: false }) nombre!: string;
  @Column({ type: 'varchar', nullable: false }) sku!: string;
  @Column({ type: 'varchar', nullable: true }) descripcion!: string | null;
  @Column({ type: 'numeric', nullable: false }) precio!: string;
  @Column({ type: 'boolean', nullable: false }) activo!: boolean;
  @Column({ type: 'timestamptz', nullable: false }) creado_en!: Date;
  @Column({ type: 'uuid', nullable: true }) creado_por!: string | null;
  @Column({ type: 'timestamptz', nullable: false }) actualizado_en!: Date;
  @Column({ type: 'uuid', nullable: true }) actualizado_por!: string | null;
  @Column({ type: 'integer', nullable: false }) version!: number;
}

@Entity({ name: 'petshop_existencia', schema: 'vet', synchronize: false })
export class PetshopExistencia {
  @PrimaryColumn({ type: 'uuid', nullable: false }) id!: string;
  @Column({ type: 'uuid', nullable: false }) organizacion_id!: string;
  @Column({ type: 'uuid', nullable: false }) producto_id!: string;
  @Column({ type: 'uuid', nullable: false }) sede_id!: string;
  @Column({ type: 'integer', nullable: false }) cantidad!: number;
  @Column({ type: 'integer', nullable: false }) umbral!: number;
  @Column({ type: 'timestamptz', nullable: false }) creado_en!: Date;
  @Column({ type: 'uuid', nullable: true }) creado_por!: string | null;
  @Column({ type: 'timestamptz', nullable: false }) actualizado_en!: Date;
  @Column({ type: 'uuid', nullable: true }) actualizado_por!: string | null;
  @Column({ type: 'integer', nullable: false }) version!: number;
}

@Entity({ name: 'petshop_venta', schema: 'vet', synchronize: false })
export class PetshopVenta {
  @PrimaryColumn({ type: 'uuid', nullable: false }) id!: string;
  @Column({ type: 'uuid', nullable: false }) organizacion_id!: string;
  @Column({ type: 'uuid', nullable: false }) sede_id!: string;
  @Column({ type: 'numeric', nullable: false }) total!: string;
  @Column({ type: 'text', nullable: false }) estado!: 'confirmada' | 'anulada';
  @Column({ type: 'timestamptz', nullable: false }) creado_en!: Date;
  @Column({ type: 'uuid', nullable: false }) creado_por!: string;
  @Column({ type: 'integer', nullable: false }) version!: number;
  @Column({ type: 'timestamptz', nullable: true }) anulada_en!: Date | null;
  @Column({ type: 'uuid', nullable: true }) anulada_por!: string | null;
  @Column({ type: 'varchar', nullable: true }) motivo_anulacion!: string | null;
}

@Entity({ name: 'petshop_venta_linea', schema: 'vet', synchronize: false })
export class PetshopVentaLinea {
  @PrimaryColumn({ type: 'uuid', nullable: false }) id!: string;
  @Column({ type: 'uuid', nullable: false }) organizacion_id!: string;
  @Column({ type: 'uuid', nullable: false }) venta_id!: string;
  @Column({ type: 'uuid', nullable: false }) producto_id!: string;
  @Column({ type: 'varchar', nullable: false }) nombre!: string;
  @Column({ type: 'varchar', nullable: false }) sku!: string;
  @Column({ type: 'integer', nullable: false }) cantidad!: number;
  @Column({ type: 'numeric', nullable: false }) precio!: string;
  @Column({ type: 'numeric', nullable: false }) subtotal!: string;
}

@Entity({ name: 'petshop_movimiento', schema: 'vet', synchronize: false })
export class PetshopMovimiento {
  @PrimaryColumn({ type: 'uuid', nullable: false }) id!: string;
  @Column({ type: 'uuid', nullable: false }) organizacion_id!: string;
  @Column({ type: 'uuid', nullable: false }) producto_id!: string;
  @Column({ type: 'uuid', nullable: false }) sede_id!: string;
  @Column({ type: 'text', nullable: false }) tipo!: string;
  @Column({ type: 'integer', nullable: false }) cantidad!: number;
  @Column({ type: 'integer', nullable: false }) saldo_posterior!: number;
  @Column({ type: 'varchar', nullable: false }) nombre!: string;
  @Column({ type: 'varchar', nullable: false }) sku!: string;
  @Column({ type: 'varchar', nullable: false }) motivo!: string;
  @Column({ type: 'date', nullable: false }) fecha!: string;
  @Column({ type: 'numeric', nullable: true }) costo_unitario!: string | null;
  @Column({ type: 'uuid', nullable: true }) venta_id!: string | null;
  @Column({ type: 'timestamptz', nullable: false }) creado_en!: Date;
  @Column({ type: 'uuid', nullable: false }) creado_por!: string;
}

@Entity({ name: 'petshop_operacion', schema: 'vet', synchronize: false })
export class PetshopOperacion {
  @PrimaryColumn({ type: 'uuid', nullable: false }) id!: string;
  @Column({ type: 'uuid', nullable: false }) organizacion_id!: string;
  @Column({ type: 'uuid', nullable: false }) usuario_id!: string;
  @Column({ type: 'uuid', nullable: false }) clave!: string;
  @Column({ type: 'text', nullable: false }) operacion!: string;
  @Column({ type: 'char', nullable: false }) request_hash!: string;
  @Column({ type: 'uuid', nullable: true }) sede_id!: string | null;
  @Column({ type: 'jsonb', nullable: false }) respuesta!: Record<
    string,
    unknown
  >;
  @Column({ type: 'timestamptz', nullable: false }) creado_en!: Date;
}

export const petshopEntities = [
  PetshopProducto,
  PetshopExistencia,
  PetshopVenta,
  PetshopVentaLinea,
  PetshopMovimiento,
  PetshopOperacion,
];
