import { MigrationInterface, QueryRunner } from 'typeorm';
// Congelado en esta migración: no depender del catálogo de permisos futuro.
const PETSHOP_PERMISSIONS = [
  'petshop.inventory.read',
  'petshop.product.manage',
  'petshop.receipt.create',
  'petshop.stock.adjust',
  'petshop.sale.create',
  'petshop.sale.read',
  'petshop.sale.cancel',
  'petshop.metrics.read',
];

export class Petshop1796600000000 implements MigrationInterface {
  async up(runner: QueryRunner): Promise<void> {
    await runner.query(`
      CREATE TABLE vet.petshop_producto (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES vet.organizacion(id),
        nombre varchar(160) NOT NULL CHECK(length(trim(nombre))>0),
        sku varchar(64) NOT NULL CHECK(sku=upper(trim(sku)) AND length(sku)>0), descripcion varchar(2000),
        precio numeric(12,0) NOT NULL CHECK(precio>=0), activo boolean NOT NULL DEFAULT true,
        creado_en timestamptz NOT NULL DEFAULT now(), creado_por uuid REFERENCES vet.usuario(id),
        actualizado_en timestamptz NOT NULL DEFAULT now(), actualizado_por uuid REFERENCES vet.usuario(id), version integer NOT NULL DEFAULT 1,
        UNIQUE(organizacion_id,id), UNIQUE(organizacion_id,sku)
      );
      CREATE TABLE vet.petshop_existencia (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES vet.organizacion(id),
        producto_id uuid NOT NULL, sede_id uuid NOT NULL,
        cantidad integer NOT NULL DEFAULT 0 CHECK(cantidad BETWEEN 0 AND 1000000000),
        umbral integer NOT NULL DEFAULT 0 CHECK(umbral BETWEEN 0 AND 1000000000),
        creado_en timestamptz NOT NULL DEFAULT now(), creado_por uuid REFERENCES vet.usuario(id),
        actualizado_en timestamptz NOT NULL DEFAULT now(), actualizado_por uuid REFERENCES vet.usuario(id), version integer NOT NULL DEFAULT 1,
        UNIQUE(organizacion_id,producto_id,sede_id),
        FOREIGN KEY(organizacion_id,producto_id) REFERENCES vet.petshop_producto(organizacion_id,id),
        FOREIGN KEY(organizacion_id,sede_id) REFERENCES vet.sede(organizacion_id,id)
      );
      CREATE TABLE vet.petshop_venta (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES vet.organizacion(id), sede_id uuid NOT NULL,
        total numeric(16,0) NOT NULL CHECK(total>=0), estado text NOT NULL DEFAULT 'confirmada' CHECK(estado IN ('confirmada','anulada')),
        creado_en timestamptz NOT NULL DEFAULT now(), creado_por uuid NOT NULL REFERENCES vet.usuario(id), version integer NOT NULL DEFAULT 1,
        anulada_en timestamptz, anulada_por uuid REFERENCES vet.usuario(id), motivo_anulacion varchar(500),
        UNIQUE(organizacion_id,id), UNIQUE(organizacion_id,id,sede_id),
        FOREIGN KEY(organizacion_id,sede_id) REFERENCES vet.sede(organizacion_id,id),
        CHECK((estado='confirmada' AND num_nonnulls(anulada_en,anulada_por,motivo_anulacion)=0) OR
          (estado='anulada' AND num_nonnulls(anulada_en,anulada_por,motivo_anulacion)=3 AND length(trim(motivo_anulacion))>=3))
      );
      CREATE TABLE vet.petshop_venta_linea (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES vet.organizacion(id),
        venta_id uuid NOT NULL, producto_id uuid NOT NULL, nombre varchar(160) NOT NULL, sku varchar(64) NOT NULL,
        cantidad integer NOT NULL CHECK(cantidad BETWEEN 1 AND 1000000000), precio numeric(12,0) NOT NULL CHECK(precio>=0),
        subtotal numeric(16,0) NOT NULL CHECK(subtotal=cantidad::numeric*precio),
        UNIQUE(organizacion_id,venta_id,producto_id),
        FOREIGN KEY(organizacion_id,venta_id) REFERENCES vet.petshop_venta(organizacion_id,id),
        FOREIGN KEY(organizacion_id,producto_id) REFERENCES vet.petshop_producto(organizacion_id,id)
      );
      CREATE TABLE vet.petshop_movimiento (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES vet.organizacion(id),
        producto_id uuid NOT NULL, sede_id uuid NOT NULL, tipo text NOT NULL CHECK(tipo IN ('inicial','entrada','ajuste','venta','anulacion')),
        cantidad integer NOT NULL CHECK(cantidad BETWEEN -1000000000 AND 1000000000 AND cantidad<>0),
        saldo_posterior integer NOT NULL CHECK(saldo_posterior BETWEEN 0 AND 1000000000),
        nombre varchar(160) NOT NULL, sku varchar(64) NOT NULL, motivo varchar(500) NOT NULL CHECK(length(trim(motivo))>=3),
        fecha date NOT NULL, costo_unitario numeric(12,0) CHECK(costo_unitario>=0), venta_id uuid,
        creado_en timestamptz NOT NULL DEFAULT now(), creado_por uuid NOT NULL REFERENCES vet.usuario(id),
        FOREIGN KEY(organizacion_id,producto_id) REFERENCES vet.petshop_producto(organizacion_id,id),
        FOREIGN KEY(organizacion_id,sede_id) REFERENCES vet.sede(organizacion_id,id),
        FOREIGN KEY(organizacion_id,venta_id,sede_id) REFERENCES vet.petshop_venta(organizacion_id,id,sede_id),
        FOREIGN KEY(organizacion_id,venta_id,producto_id) REFERENCES vet.petshop_venta_linea(organizacion_id,venta_id,producto_id),
        CHECK((tipo IN ('inicial','entrada') AND costo_unitario IS NOT NULL) OR (tipo NOT IN ('inicial','entrada') AND costo_unitario IS NULL)),
        CHECK((tipo IN ('venta','anulacion') AND venta_id IS NOT NULL) OR (tipo NOT IN ('venta','anulacion') AND venta_id IS NULL)),
        CHECK((tipo IN ('inicial','entrada','anulacion') AND cantidad>0) OR (tipo='venta' AND cantidad<0) OR tipo='ajuste'),
        UNIQUE(organizacion_id,venta_id,producto_id,tipo)
      );
      CREATE TABLE vet.petshop_operacion (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES vet.organizacion(id),
        usuario_id uuid NOT NULL REFERENCES vet.usuario(id), clave uuid NOT NULL, operacion text NOT NULL,
        request_hash char(64) NOT NULL, sede_id uuid, respuesta jsonb NOT NULL, creado_en timestamptz NOT NULL DEFAULT now(),
        UNIQUE(organizacion_id,usuario_id,clave), FOREIGN KEY(organizacion_id,sede_id) REFERENCES vet.sede(organizacion_id,id)
      );
      CREATE INDEX ix_petshop_movimiento_fecha ON vet.petshop_movimiento(organizacion_id,sede_id,fecha,creado_en,id);
      CREATE INDEX ix_petshop_movimiento_producto ON vet.petshop_movimiento(organizacion_id,producto_id,sede_id,creado_en,id);
      CREATE INDEX ix_petshop_venta_fecha ON vet.petshop_venta(organizacion_id,sede_id,creado_en,id);

      CREATE FUNCTION vet.petshop_aplicar_movimiento() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,vet AS $$
      DECLARE unidades integer;
      BEGIN
        IF NEW.organizacion_id IS DISTINCT FROM nullif(current_setting('app.organizacion_id',true),'')::uuid THEN
          RAISE EXCEPTION 'Contexto de organizacion invalido' USING ERRCODE='42501';
        END IF;
        IF NEW.venta_id IS NOT NULL THEN
          SELECT cantidad INTO unidades FROM vet.petshop_venta_linea
            WHERE organizacion_id=NEW.organizacion_id AND venta_id=NEW.venta_id AND producto_id=NEW.producto_id;
          IF unidades IS NULL OR NEW.cantidad IS DISTINCT FROM (CASE WHEN NEW.tipo='venta' THEN -unidades ELSE unidades END) THEN
            RAISE EXCEPTION 'Movimiento incompatible con linea' USING ERRCODE='23514';
          END IF;
        END IF;
        INSERT INTO vet.petshop_existencia(organizacion_id,producto_id,sede_id) VALUES(NEW.organizacion_id,NEW.producto_id,NEW.sede_id)
          ON CONFLICT(organizacion_id,producto_id,sede_id) DO NOTHING;
        UPDATE vet.petshop_existencia SET cantidad=cantidad+NEW.cantidad
          WHERE organizacion_id=NEW.organizacion_id AND producto_id=NEW.producto_id AND sede_id=NEW.sede_id
          RETURNING cantidad INTO NEW.saldo_posterior;
        RETURN NEW;
      END $$;
      REVOKE ALL ON FUNCTION vet.petshop_aplicar_movimiento() FROM PUBLIC;
      CREATE TRIGGER b_aplicar BEFORE INSERT ON vet.petshop_movimiento FOR EACH ROW EXECUTE FUNCTION vet.petshop_aplicar_movimiento();

      CREATE FUNCTION vet.petshop_proteger_venta() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,vet AS $$
      BEGIN
        IF TG_OP='DELETE' OR OLD.estado<>'confirmada' OR NEW.estado<>'anulada' OR
          (to_jsonb(NEW)-ARRAY['estado','version','anulada_en','anulada_por','motivo_anulacion']) IS DISTINCT FROM
          (to_jsonb(OLD)-ARRAY['estado','version','anulada_en','anulada_por','motivo_anulacion']) THEN
          RAISE EXCEPTION 'Venta inmutable';
        END IF;
        NEW.version:=OLD.version+1;
        RETURN NEW;
      END $$;
      CREATE TRIGGER a_inmutable BEFORE UPDATE OR DELETE ON vet.petshop_venta FOR EACH ROW EXECUTE FUNCTION vet.petshop_proteger_venta();

      CREATE FUNCTION vet.petshop_validar_venta() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,vet AS $$
      DECLARE venta vet.petshop_venta; unidades integer; importe numeric;
      BEGIN
        SELECT * INTO venta FROM vet.petshop_venta WHERE organizacion_id=NEW.organizacion_id AND id=CASE WHEN TG_TABLE_NAME='petshop_venta' THEN NEW.id ELSE (to_jsonb(NEW)->>'venta_id')::uuid END;
        SELECT count(*),coalesce(sum(subtotal),0) INTO unidades,importe FROM vet.petshop_venta_linea WHERE organizacion_id=venta.organizacion_id AND venta_id=venta.id;
        IF unidades NOT BETWEEN 1 AND 100 OR importe<>venta.total OR EXISTS(
          SELECT 1 FROM vet.petshop_venta_linea l WHERE l.organizacion_id=venta.organizacion_id AND l.venta_id=venta.id AND
          (NOT EXISTS(SELECT 1 FROM vet.petshop_movimiento m WHERE m.organizacion_id=l.organizacion_id AND m.venta_id=l.venta_id AND m.producto_id=l.producto_id AND m.tipo='venta') OR
          (venta.estado='anulada' AND NOT EXISTS(SELECT 1 FROM vet.petshop_movimiento m WHERE m.organizacion_id=l.organizacion_id AND m.venta_id=l.venta_id AND m.producto_id=l.producto_id AND m.tipo='anulacion')))) THEN
          RAISE EXCEPTION 'Venta incompleta' USING ERRCODE='23514';
        END IF;
        IF venta.estado='confirmada' AND EXISTS(SELECT 1 FROM vet.petshop_movimiento WHERE organizacion_id=venta.organizacion_id AND venta_id=venta.id AND tipo='anulacion') THEN
          RAISE EXCEPTION 'Compensacion sin anulacion' USING ERRCODE='23514';
        END IF;
        RETURN NULL;
      END $$;
      CREATE CONSTRAINT TRIGGER zz_integridad AFTER INSERT OR UPDATE ON vet.petshop_venta DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION vet.petshop_validar_venta();
      CREATE CONSTRAINT TRIGGER zz_integridad AFTER INSERT ON vet.petshop_venta_linea DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION vet.petshop_validar_venta();
      CREATE CONSTRAINT TRIGGER zz_integridad AFTER INSERT ON vet.petshop_movimiento DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.venta_id IS NOT NULL) EXECUTE FUNCTION vet.petshop_validar_venta();
    `);
    for (const table of [
      'producto',
      'existencia',
      'venta',
      'venta_linea',
      'movimiento',
      'operacion',
    ]) {
      await runner.query(`
        ALTER TABLE vet.petshop_${table} ENABLE ROW LEVEL SECURITY;
        CREATE POLICY aislamiento_organizacion ON vet.petshop_${table}
          USING(organizacion_id=nullif(current_setting('app.organizacion_id',true),'')::uuid ${table === 'operacion' ? "AND usuario_id=nullif(current_setting('app.usuario_id',true),'')::uuid" : ''})
          WITH CHECK(organizacion_id=nullif(current_setting('app.organizacion_id',true),'')::uuid ${table === 'operacion' ? "AND usuario_id=nullif(current_setting('app.usuario_id',true),'')::uuid" : ''});
        CREATE TRIGGER zz_auditoria AFTER INSERT OR UPDATE ON vet.petshop_${table} FOR EACH ROW EXECUTE FUNCTION vet.auditar_cambio();
        GRANT SELECT ON vet.petshop_${table} TO superkanes_app;
      `);
      if (['venta_linea', 'movimiento', 'operacion'].includes(table)) {
        await runner.query(
          `CREATE TRIGGER a_inmutable BEFORE UPDATE OR DELETE ON vet.petshop_${table} FOR EACH ROW EXECUTE FUNCTION vet.impedir_mutacion()`,
        );
      }
      if (['producto', 'existencia'].includes(table)) {
        await runner.query(
          `CREATE TRIGGER b_metadata BEFORE INSERT OR UPDATE ON vet.petshop_${table} FOR EACH ROW EXECUTE FUNCTION vet.actualizar_metadata()`,
        );
      }
    }
    await runner.query(`
      GRANT INSERT ON vet.petshop_producto,vet.petshop_venta,vet.petshop_venta_linea,vet.petshop_movimiento,vet.petshop_operacion TO superkanes_app;
      GRANT UPDATE(nombre,sku,descripcion,precio,activo) ON vet.petshop_producto TO superkanes_app;
      GRANT INSERT(organizacion_id,producto_id,sede_id,umbral), UPDATE(umbral) ON vet.petshop_existencia TO superkanes_app;
      GRANT UPDATE(estado,anulada_en,anulada_por,motivo_anulacion) ON vet.petshop_venta TO superkanes_app;
    `);
    for (const code of PETSHOP_PERMISSIONS) {
      await runner.query(
        'INSERT INTO vet.permiso(codigo,descripcion) VALUES($1,$2) ON CONFLICT(codigo) DO NOTHING',
        [code, `Petshop: ${code}`],
      );
    }
  }
  down(): Promise<void> {
    return Promise.reject(
      new Error(
        'Conservar inventario y ventas; usar migración correctiva o restaurar respaldo coherente.',
      ),
    );
  }
}
