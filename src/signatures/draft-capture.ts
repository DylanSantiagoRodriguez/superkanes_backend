import { PickType } from '@nestjs/swagger';
import { IsOptional, IsUUID, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateRevisionClinicaDto } from '../modules/revision-clinica/dto/create-revision-clinica.dto';
import { validateClinicalDocument } from '../resources/clinical-document';

export class CaptureContextDto {
  @IsOptional() @IsUUID() atencion_id?: string;
  @IsOptional() @IsUUID() mascota_id?: string;
  @IsOptional() @IsUUID() sede_id?: string;
  @IsOptional() @IsUUID() revision_id?: string;
}
export class CaptureDocumentDto extends PickType(CreateRevisionClinicaDto, [
  'motivo_consulta',
  'anamnesis',
  'examen_fisico',
  'evaluacion',
  'plan',
  'documento',
] as const) {}
export class CaptureDto extends CaptureContextDto {
  @IsUUID() tutor_id!: string;
  @ValidateNested() @Type(() => CaptureDocumentDto) draft!: CaptureDocumentDto;
}
export class AttachCaptureDto {
  @IsUUID() revision_id!: string;
}
export function captureDocument(
  row: Record<string, unknown>,
): Record<string, unknown> {
  return {
    ...Object.fromEntries(
      [
        'motivo_consulta',
        'anamnesis',
        'examen_fisico',
        'evaluacion',
        'plan',
      ].map((k) => [k, row[k] || null]),
    ),
    documento: row.documento ? validateClinicalDocument(row.documento) : null,
  };
}
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object')
    return (
      '{' +
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => JSON.stringify(k) + ':' + canonical(v))
        .join(',') +
      '}'
    );
  return JSON.stringify(value);
}
