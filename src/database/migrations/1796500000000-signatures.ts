import { MigrationInterface, QueryRunner } from 'typeorm';

export class Signatures1796500000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE vet.solicitud_firma (
        id uuid PRIMARY KEY,
        organizacion_id uuid NOT NULL REFERENCES vet.organizacion(id),
        creado_por uuid NOT NULL REFERENCES vet.usuario(id),
        sesion_id uuid NOT NULL,
        clave uuid NOT NULL,
        request_hash char(64) NOT NULL,
        token_hash char(64) NOT NULL UNIQUE,
        revision_id uuid,
        consentimiento_id uuid,
        tutor_id uuid NOT NULL,
        version_documento integer NOT NULL CHECK(version_documento>0),
        documento_snapshot jsonb NOT NULL,
        identidad_snapshot jsonb NOT NULL,
        hash_documento char(64) NOT NULL,
        creado_en timestamptz NOT NULL DEFAULT now(),
        vence_en timestamptz NOT NULL DEFAULT now()+interval '10 minutes',
        estado text NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','firmada','cancelada')),
        version integer NOT NULL DEFAULT 1,
        imagen_archivo_id uuid,
        word_archivo_id uuid,
        firmado_en timestamptz,
        envio_clave uuid,
        envio_hash char(64),
        UNIQUE(organizacion_id,creado_por,clave),
        CHECK(num_nonnulls(revision_id,consentimiento_id)=1),
        CHECK((estado='firmada' AND num_nonnulls(imagen_archivo_id,word_archivo_id,firmado_en,envio_clave,envio_hash)=5) OR (estado<>'firmada' AND num_nonnulls(imagen_archivo_id,word_archivo_id,firmado_en,envio_clave,envio_hash)=0)),
        FOREIGN KEY(organizacion_id,revision_id) REFERENCES vet.revision_clinica(organizacion_id,id),
        FOREIGN KEY(organizacion_id,consentimiento_id) REFERENCES vet.consentimiento(organizacion_id,id),
        FOREIGN KEY(organizacion_id,tutor_id) REFERENCES vet.tutor(organizacion_id,id),
        FOREIGN KEY(organizacion_id,imagen_archivo_id) REFERENCES vet.archivo(organizacion_id,id),
        FOREIGN KEY(organizacion_id,word_archivo_id) REFERENCES vet.archivo(organizacion_id,id)
      );
      CREATE UNIQUE INDEX uq_firma_destino ON vet.solicitud_firma(organizacion_id,coalesce(revision_id,consentimiento_id)) WHERE estado='firmada';
      CREATE INDEX ix_firma_destino ON vet.solicitud_firma(organizacion_id,coalesce(revision_id,consentimiento_id),creado_en);
      ALTER TABLE vet.solicitud_firma ENABLE ROW LEVEL SECURITY;
      CREATE POLICY aislamiento_organizacion ON vet.solicitud_firma
        USING(organizacion_id=nullif(current_setting('app.organizacion_id',true),'')::uuid)
        WITH CHECK(organizacion_id=nullif(current_setting('app.organizacion_id',true),'')::uuid);
      CREATE FUNCTION vet.proteger_solicitud_firma() RETURNS trigger
      LANGUAGE plpgsql SET search_path=pg_catalog,vet AS $$
      BEGIN
        IF TG_OP='DELETE' OR OLD.estado<>'pendiente' THEN RAISE EXCEPTION 'Evidencia de firma inmutable'; END IF;
        IF (to_jsonb(NEW)-ARRAY['estado','version','imagen_archivo_id','word_archivo_id','firmado_en','envio_clave','envio_hash'])
          IS DISTINCT FROM (to_jsonb(OLD)-ARRAY['estado','version','imagen_archivo_id','word_archivo_id','firmado_en','envio_clave','envio_hash'])
          OR NEW.estado NOT IN ('firmada','cancelada') THEN RAISE EXCEPTION 'Transicion de firma invalida'; END IF;
        NEW.version:=OLD.version+1;
        RETURN NEW;
      END $$;
      CREATE TRIGGER a_inmutable BEFORE UPDATE OR DELETE ON vet.solicitud_firma FOR EACH ROW EXECUTE FUNCTION vet.proteger_solicitud_firma();
      CREATE TRIGGER zz_auditoria AFTER INSERT OR UPDATE ON vet.solicitud_firma FOR EACH ROW EXECUTE FUNCTION vet.auditar_cambio();
      GRANT SELECT,INSERT ON vet.solicitud_firma TO superkanes_app;
      GRANT UPDATE(estado,imagen_archivo_id,word_archivo_id,firmado_en,envio_clave,envio_hash) ON vet.solicitud_firma TO superkanes_app;
      CREATE FUNCTION api.resolve_firma_token(digest text)
        RETURNS TABLE(id uuid,organizacion_id uuid,creado_por uuid,sesion_id uuid)
        LANGUAGE sql SECURITY DEFINER STABLE SET search_path=pg_catalog,vet AS $$
        SELECT s.id,s.organizacion_id,s.creado_por,s.sesion_id FROM vet.solicitud_firma s
          WHERE s.token_hash=digest AND s.vence_en>now() AND s.estado<>'cancelada'
          AND length(digest)=64 LIMIT 1
        $$;
      REVOKE ALL ON FUNCTION api.resolve_firma_token(text) FROM PUBLIC;
      GRANT EXECUTE ON FUNCTION api.resolve_firma_token(text) TO superkanes_app;
    `);
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Conservar evidencia de firmas; aplicar migración correctiva o restaurar respaldo coherente.',
      ),
    );
  }
}
