import { MigrationInterface, QueryRunner } from 'typeorm';

export class DraftSignatures1796501000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      DROP INDEX vet.uq_firma_destino;
      CREATE UNIQUE INDEX uq_firma_revision_version ON vet.solicitud_firma(organizacion_id,revision_id,version_documento) WHERE estado='firmada' AND revision_id IS NOT NULL;
      CREATE UNIQUE INDEX uq_firma_consentimiento ON vet.solicitud_firma(organizacion_id,consentimiento_id) WHERE estado='firmada' AND consentimiento_id IS NOT NULL;
    `);
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Conservar firmas de cada versión; aplicar migración correctiva sin eliminar evidencia.',
      ),
    );
  }
}
