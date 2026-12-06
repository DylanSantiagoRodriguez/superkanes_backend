import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  Equals,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  NotEquals,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
const optional = () =>
  ValidateIf((_object, value: unknown) => value !== undefined);
const trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
const sku = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  );
const money = /^(0|[1-9]\d{0,11})$/;

export class ProductDto {
  @trim() @IsString() @MinLength(1) @MaxLength(160) nombre!: string;
  @sku() @IsString() @MinLength(1) @MaxLength(64) sku!: string;
  @ValidateIf((_o, v: unknown) => v !== undefined && v !== null)
  @IsString()
  @MaxLength(2000)
  descripcion?: string | null;
  @Matches(money) precio!: string;
  @optional() @IsBoolean() activo?: boolean;
}
export class UpdateProductDto {
  @optional() @trim() @IsString() @MinLength(1) @MaxLength(160) nombre?: string;
  @optional() @sku() @IsString() @MinLength(1) @MaxLength(64) sku?: string;
  @ValidateIf((_o, v: unknown) => v !== undefined && v !== null)
  @IsString()
  @MaxLength(2000)
  descripcion?: string | null;
  @optional() @Matches(money) precio?: string;
  @optional() @IsBoolean() activo?: boolean;
}
export class ReceiptDto {
  @IsUUID() producto_id!: string;
  @IsUUID() sede_id!: string;
  @IsInt() @Min(1) @Max(1000000000) cantidad!: number;
  @Matches(money) costo_unitario!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsISO8601({ strict: true }) fecha!: string;
  @IsIn(['entrada', 'inicial']) origen!: 'entrada' | 'inicial';
  @trim() @IsString() @MinLength(3) @MaxLength(500) motivo!: string;
}
export class AdjustmentDto {
  @IsUUID() producto_id!: string;
  @IsUUID() sede_id!: string;
  @IsInt() @NotEquals(0) @Min(-1000000000) @Max(1000000000) cantidad!: number;
  @trim() @IsString() @MinLength(3) @MaxLength(500) motivo!: string;
}
export class ThresholdDto {
  @IsInt() @Min(0) @Max(1000000000) umbral!: number;
}
export class SaleLineDto {
  @IsUUID() producto_id!: string;
  @IsInt() @Min(1) @Max(1000000000) cantidad!: number;
  @Matches(money) precio!: string;
  @IsInt() @Min(1) @Max(2147483647) version_producto!: number;
}
export class SaleDto {
  @IsUUID() sede_id!: string;
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => SaleLineDto)
  lineas!: SaleLineDto[];
}
export class CancelSaleDto {
  @trim() @IsString() @MinLength(3) @MaxLength(500) motivo!: string;
  @Equals(true) mercancia_reintegrada!: boolean;
}
export class PetshopQueryDto {
  @optional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 25;
  @optional() @Type(() => Number) @IsInt() @Min(0) @Max(1000000000) offset = 0;
  @optional() @trim() @IsString() @MaxLength(160) search?: string;
  @optional() @IsUUID() sede_id?: string;
  @optional() @IsUUID() producto_id?: string;
  @optional() @IsIn(['true', 'false']) activo?: string;
  @optional() @IsIn(['true', 'false']) bajo?: string;
  @optional()
  @IsIn(['inicial', 'entrada', 'ajuste', 'venta', 'anulacion'])
  tipo?: string;
  @optional() @IsIn(['confirmada', 'anulada']) estado?: string;
  @optional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  desde?: string;
  @optional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  hasta?: string;
}
