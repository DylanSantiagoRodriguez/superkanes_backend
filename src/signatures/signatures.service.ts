import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomUUID } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { CaptureContextDto, captureDocument, canonical } from './draft-capture';
import { Identity } from '../auth/token.service';
import {
  Access,
  ResourceAccessService,
} from '../resources/resource-access.service';
import { Action, resource, Row } from '../resources/resource-registry';
import { expectedVersion } from '../resources/resource-validation';
import { StorageService } from '../storage/storage.service';
import { documentText } from '../storage/clinical-document-files';
import {
  digest,
  signatureImage,
  SignatureSnapshot,
  signatureWord,
} from './signature-document';

type Kind = 'historia' | 'consentimiento';
type Session = Row & {
  id: string;
  organizacion_id: string;
  creado_por: string;
  sesion_id: string;
  revision_id: string | null;
  consentimiento_id: string | null;
  tutor_id: string;
  estado: string;
  version: number;
  version_documento: number;
  documento_snapshot: SignatureSnapshot;
  identidad_snapshot: Row;
  hash_documento: string;
  vence_en: Date;
};
const textValue = (value: unknown, fallback = '') =>
  typeof value === 'string' ||
  typeof value === 'number' ||
  typeof value === 'boolean'
    ? String(value)
    : fallback;
const identityFields = (r: Row): Row =>
  Object.fromEntries(
    [
      'nombres',
      'apellidos',
      'pais_documento',
      'tipo_documento',
      'numero_documento',
    ].map((k) => [k, r[k] ?? null]),
  );
const signerName = (r: Row) => `${String(r.nombres)} ${String(r.apellidos)}`;

@Injectable()
export class SignaturesService {
  constructor(
    private readonly access: ResourceAccessService,
    private readonly storage: StorageService,
    private readonly source: DataSource,
    private readonly config: ConfigService,
  ) {}

  async captureContext(
    identity: Identity,
    org: string,
    context: CaptureContextDto,
  ) {
    if (identity.issuer !== 'local' || !identity.sessionId)
      throw new ForbiddenException();
    const sessions: { platform_admin: boolean }[] = await this.source.query(
      'SELECT * FROM auth.resolve_session($1,$2)',
      [identity.sessionId, identity.subject],
    );
    if (!sessions[0])
      throw new GoneException('Sesión del operador no disponible');
    const current = { ...identity, platformAdmin: sessions[0].platform_admin };
    return this.access.run(current, org, async (m, a) => {
      let patient: Row, site: Row;
      if (context.revision_id) {
        const target = await this.target(
          m,
          a,
          'historia',
          context.revision_id,
          true,
        );
        if (target.row.estado !== 'borrador')
          throw new ConflictException(
            'La historia cerrada requiere una corrección',
          );
        patient = target.patient;
        site = target.site;
      } else {
        if (context.atencion_id) {
          const attention = await this.find(
            m,
            a,
            'atencion_clinica',
            context.atencion_id,
            'update',
          );
          const authors: Row[] = await m.query(
            'SELECT p.id FROM vet.profesional p JOIN vet.membresia b ON b.id=p.membresia_id AND b.organizacion_id=p.organizacion_id WHERE p.organizacion_id=$1 AND b.usuario_id=$2 AND b.activo AND p.id=$3',
            [org, a.userId, attention.profesional_id],
          );
          if (!authors.length) throw new ForbiddenException();
          context = {
            ...context,
            mascota_id: String(attention.mascota_id),
            sede_id: String(attention.sede_id),
          };
        }
        if (!context.mascota_id || !context.sede_id)
          throw new BadRequestException(
            'Selecciona mascota y sede antes de capturar la firma',
          );
        patient = await this.find(m, a, 'mascota', context.mascota_id);
        site = await this.find(m, a, 'sede', context.sede_id);
        for (const [name, action] of [
          ['atencion_clinica', 'create'],
          ['revision_clinica', 'create'],
          ['revision_clinica', 'update'],
        ] as const) {
          const grants = this.access.authorize(a, resource(name), action);
          if (!grants.has(null) && !grants.has(String(site.id)))
            throw new ForbiddenException();
        }
        const authors: Row[] = await m.query(
          'SELECT p.id FROM vet.profesional p JOIN vet.membresia b ON b.id=p.membresia_id AND b.organizacion_id=p.organizacion_id WHERE p.organizacion_id=$1 AND b.usuario_id=$2 AND b.activo',
          [org, a.userId],
        );
        if (!authors.length)
          throw new ForbiddenException('Profesional no habilitado');
      }
      for (const action of ['read', 'create'] as const)
        this.scope(a, 'archivo', action, 'r', []);
      const tutors = await this.tutors(m, a, patient, site, true);
      return { patient, site, tutors, identity: current };
    });
  }
  verifyCapturedDocument(
    identity: Identity,
    org: string,
    id: string,
    patientId: string,
    siteId: string,
    content: string,
    attentionId?: string,
  ) {
    return this.access.run(identity, org, async (m, a) => {
      const target = await this.target(m, a, 'historia', id, true);
      if (
        (attentionId && target.parent.id !== attentionId) ||
        target.row.estado !== 'borrador' ||
        target.patient.id !== patientId ||
        target.site.id !== siteId ||
        canonical(captureDocument(target.row)) !== content
      )
        throw new ConflictException(
          'El documento cambió desde la captura. Solicita una firma nueva.',
        );
      return target.row;
    });
  }
  captureToken(id: string) {
    return this.token(`capture:${id}`);
  }
  private kind(value: string): Kind {
    if (value !== 'historia' && value !== 'consentimiento')
      throw new BadRequestException('Tipo de documento inválido');
    return value;
  }
  private token(id: string) {
    return createHmac(
      'sha256',
      Buffer.from(this.config.getOrThrow<string>('AUTH_JWT_SECRET'), 'base64'),
    )
      .update(`superkanes:signature:v1:${id}`)
      .digest('base64url');
  }
  private scope(
    a: Access,
    table: string,
    action: Action,
    alias: string,
    params: unknown[],
  ) {
    const r = resource(table);
    return this.access.scopeSql(
      r,
      alias,
      this.access.authorize(a, r, action),
      params,
    );
  }
  private async find(
    m: EntityManager,
    a: Access,
    table: string,
    id: string,
    action: Action = 'read',
    lock = false,
  ): Promise<Row> {
    const params: unknown[] = [a.organizationId, id];
    const scope = this.scope(a, table, action, 'r', params);
    const rows: Row[] = await m.query(
      `SELECT r.* FROM vet."${table}" r WHERE r.organizacion_id=$1 AND r.id=$2 AND ${scope}${lock ? ' FOR UPDATE OF r' : ''}`,
      params,
    );
    if (!rows[0]) throw new NotFoundException('Registro no disponible');
    return rows[0];
  }
  private async target(
    m: EntityManager,
    a: Access,
    kind: Kind,
    id: string,
    write = false,
  ) {
    const row = await this.find(
      m,
      a,
      kind === 'historia' ? 'revision_clinica' : 'consentimiento',
      id,
      write ? 'update' : 'read',
      write,
    );
    // Writes also require read access; a write grant must not reveal a hidden document.
    if (write)
      await this.find(
        m,
        a,
        kind === 'historia' ? 'revision_clinica' : 'consentimiento',
        id,
      );
    const parent = await this.find(
      m,
      a,
      row.atencion_id ? 'atencion_clinica' : 'servicio_peluqueria',
      String(row.atencion_id ?? row.servicio_id),
    );
    const patient = await this.find(m, a, 'mascota', String(parent.mascota_id));
    const site = await this.find(m, a, 'sede', String(parent.sede_id));
    if (write) {
      for (const action of ['create', 'read'] as const)
        this.scope(a, 'archivo', action, 'r', []);
      if (kind === 'consentimiento') {
        const params: unknown[] = [a.organizationId, id];
        const scope = this.scope(
          a,
          'firma_consentimiento',
          'create',
          'r',
          params,
        );
        const allowed: Row[] = await m.query(
          `SELECT 1 FROM (SELECT $1::uuid AS organizacion_id,$2::uuid AS consentimiento_id) r WHERE ${scope}`,
          params,
        );
        if (!allowed.length) throw new ForbiddenException();
      }
      if (row.atencion_id) {
        const authors: Row[] = await m.query(
          `SELECT p.id FROM vet.profesional p JOIN vet.membresia b ON b.organizacion_id=p.organizacion_id AND b.id=p.membresia_id WHERE p.organizacion_id=$1 AND p.id=$2 AND b.activo AND b.usuario_id=$3 FOR SHARE OF p,b`,
          [a.organizationId, parent.profesional_id, a.userId],
        );
        if (!authors.length)
          throw new ForbiddenException(
            'La firma debe solicitarla el profesional de la atención',
          );
      }
    }
    return { row, parent, patient, site };
  }
  private async tutors(
    m: EntityManager,
    a: Access,
    patient: Row,
    site: Row,
    lock = false,
  ) {
    const params: unknown[] = [a.organizationId, patient.id, site.zona_horaria];
    const tutorScope = this.scope(a, 'tutor', 'read', 't', params);
    const linkScope = this.scope(a, 'mascota_tutor', 'read', 'l', params);
    return m.query<Row[]>(
      `SELECT t.* FROM vet.tutor t JOIN vet.mascota_tutor l ON l.organizacion_id=t.organizacion_id AND l.tutor_id=t.id WHERE l.organizacion_id=$1 AND l.mascota_id=$2 AND t.activo AND l.autorizado_consentir AND l.vigente_desde<=(now() AT TIME ZONE $3)::date AND (l.vigente_hasta IS NULL OR l.vigente_hasta>(now() AT TIME ZONE $3)::date) AND ${tutorScope} AND ${linkScope} ORDER BY t.nombres,t.id${lock ? ' FOR SHARE OF t,l' : ''}`,
      params,
    );
  }
  private assertState(kind: Kind, row: Row) {
    if (
      !(kind === 'historia' ? ['borrador', 'cerrada'] : ['pendiente']).includes(
        String(row.estado),
      )
    )
      throw new ConflictException({
        code: 'SIGNATURE_DOCUMENT_STATE',
        message:
          'Firma una revisión en borrador o cerrada, o un consentimiento pendiente',
      });
  }
  private publicRow(s: Session) {
    return {
      id: s.id,
      estado:
        s.estado === 'pendiente' && new Date(s.vence_en).getTime() <= Date.now()
          ? 'vencida'
          : s.estado,
      version: s.version,
      version_documento: s.version_documento,
      vence_en: s.vence_en,
      firmado_en: s.firmado_en,
      tutor: signerName(s.identidad_snapshot),
    };
  }
  list(identity: Identity, org: string, rawKind: string, id: string) {
    const kind = this.kind(rawKind);
    return this.access.run(identity, org, async (m, a) => {
      const { row, patient, site } = await this.target(m, a, kind, id);
      const sessions: Session[] = await m.query(
        "SELECT * FROM vet.solicitud_firma WHERE organizacion_id=$1 AND coalesce(revision_id,consentimiento_id)=$2 ORDER BY (estado='firmada') DESC,creado_en DESC LIMIT 20",
        [org, id],
      );
      let tutors: Row[] = [];
      try {
        tutors = await this.tutors(m, a, patient, site);
      } catch (e) {
        if (!(e instanceof ForbiddenException)) throw e;
      }
      await m.query(
        "SELECT vet.record_api_access('solicitud_firma',$1,'LIST')",
        [id],
      );
      return {
        data: sessions.map((s) => ({
          ...this.publicRow(s),
          vigente: kind !== 'historia' || s.version_documento === row.version,
        })),
        tutors: tutors.map((t) => ({ id: t.id, nombre: signerName(t) })),
      };
    });
  }
  create(
    identity: Identity,
    org: string,
    rawKind: string,
    id: string,
    tutorId: string,
    key: string,
    etag: string,
  ) {
    const kind = this.kind(rawKind),
      version = expectedVersion(etag);
    const requestHash = digest(JSON.stringify({ kind, id, tutorId, version }));
    return this.access.run(identity, org, async (m, a) => {
      const { row, parent, patient, site } = await this.target(
        m,
        a,
        kind,
        id,
        true,
      );
      await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        `${org}:${a.userId}:${key}`,
      ]);
      const keys: { resource: string; request_hash: string }[] = await m.query(
        'SELECT resource,request_hash FROM api.idempotency WHERE organizacion_id=$1 AND usuario_id=$2 AND key=$3 AND expires_at>now()',
        [org, a.userId, key],
      );
      if (
        keys[0] &&
        (keys[0].resource !== 'signature-session' ||
          keys[0].request_hash !== requestHash)
      )
        throw new ConflictException('Idempotency-Key ya utilizada');
      const previous: Session[] = await m.query(
        'SELECT * FROM vet.solicitud_firma WHERE organizacion_id=$1 AND creado_por=$2 AND clave=$3',
        [org, a.userId, key],
      );
      if (previous[0]) {
        if (previous[0].request_hash !== requestHash)
          throw new ConflictException('Idempotency-Key ya utilizada');
        return {
          ...this.publicRow(previous[0]),
          token: this.token(previous[0].id),
        };
      }
      if (row.version !== version)
        throw new HttpException('El documento cambió', 412);
      this.assertState(kind, row);
      const signed: Row[] = await m.query(
        "SELECT id FROM vet.solicitud_firma WHERE organizacion_id=$1 AND coalesce(revision_id,consentimiento_id)=$2 AND estado='firmada' AND ($3::text<>'historia' OR version_documento=$4)",
        [org, id, kind, version],
      );
      if (signed.length)
        throw new ConflictException('El documento ya tiene firma');
      const tutor = (await this.tutors(m, a, patient, site, true)).find(
        (t) => t.id === tutorId,
      );
      if (!tutor)
        throw new ConflictException({
          code: 'SIGNATURE_TUTOR_INVALID',
          message: 'Tutor sin autorización vigente',
        });
      const snapshot: SignatureSnapshot = {
        title:
          kind === 'historia'
            ? `Historia clínica · revisión ${String(row.numero)}`
            : 'Consentimiento',
        lines: [
          `Paciente: ${String(patient.nombre)} · ${textValue(patient.codigo)}`,
          `Documento: ${id} · versión ${version}`,
          `Sede: ${String(site.nombre)}`,
          `Fecha de atención/servicio: ${parent.fecha_atencion ? new Intl.DateTimeFormat('es-CO', { timeZone: String(site.zona_horaria), dateStyle: 'medium', timeStyle: 'short' }).format(parent.fecha_atencion instanceof Date ? parent.fecha_atencion : new Date(textValue(parent.fecha_atencion))) : String(parent.fecha_servicio)}`,
        ],
      };
      let hash: string;
      if (kind === 'historia') {
        for (const [field, label] of [
          ['motivo_consulta', 'Motivo de consulta'],
          ['anamnesis', 'Anamnesis'],
          ['examen_fisico', 'Examen físico'],
          ['evaluacion', 'Evaluación'],
          ['plan', 'Plan'],
        ])
          snapshot.lines.push(
            `${label}: ${textValue(row[field], 'No registrado')}`,
          );
        snapshot.document = row.documento;
        hash = digest(JSON.stringify(snapshot));
      } else {
        const template = await this.find(
          m,
          a,
          'plantilla_consentimiento',
          String(row.plantilla_id),
        );
        if (!template.activa || !template.publicada_en)
          throw new ConflictException('Plantilla no disponible');
        const file = await this.find(
          m,
          a,
          'archivo',
          String(row.documento_archivo_id),
        );
        if (
          file.sha256 !== row.hash_documento ||
          ![
            'application/pdf',
            'image/png',
            'image/jpeg',
            'image/webp',
          ].includes(String(file.mime_detectado))
        )
          throw new ConflictException('Documento original no disponible');
        await this.storage.clinicalContent(file, org);
        snapshot.lines.push(
          `Plantilla: ${String(template.nombre)} · versión ${String(template.numero_version)}`,
          String(template.contenido),
          `Procedimiento: ${textValue(row.procedimiento, 'Servicio de peluquería')}`,
          `Alcance: ${textValue(row.alcance, 'Según documento original')}`,
          'Decisión: aceptado',
          'Esta representación Word incluye la plantilla y los datos registrados. El archivo original consultado al firmar se conserva como documento de referencia.',
        );
        snapshot.originalFile = String(file.id);
        hash = String(row.hash_documento);
      }
      await m.query(
        "UPDATE vet.solicitud_firma SET estado='cancelada' WHERE organizacion_id=$1 AND coalesce(revision_id,consentimiento_id)=$2 AND estado='pendiente'",
        [org, id],
      );
      const sessionId = randomUUID();
      const sessions: Session[] = await m.query(
        `INSERT INTO vet.solicitud_firma(id,organizacion_id,creado_por,sesion_id,clave,request_hash,token_hash,revision_id,consentimiento_id,tutor_id,version_documento,documento_snapshot,identidad_snapshot,hash_documento) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
        [
          sessionId,
          org,
          a.userId,
          identity.sessionId,
          key,
          requestHash,
          digest(this.token(sessionId)),
          kind === 'historia' ? id : null,
          kind === 'consentimiento' ? id : null,
          tutorId,
          version,
          JSON.stringify(snapshot),
          JSON.stringify(identityFields(tutor)),
          hash,
        ],
      );
      await m.query(
        'DELETE FROM api.idempotency WHERE organizacion_id=$1 AND usuario_id=$2 AND key=$3 AND expires_at<=now()',
        [org, a.userId, key],
      );
      await m.query(
        'INSERT INTO api.idempotency(organizacion_id,usuario_id,key,resource,request_hash,response) VALUES($1,$2,$3,$4,$5,$6)',
        [
          org,
          a.userId,
          key,
          'signature-session',
          requestHash,
          JSON.stringify({ id: sessionId }),
        ],
      );
      return { ...this.publicRow(sessions[0]), token: this.token(sessionId) };
    });
  }
  private async session(m: EntityManager, a: Access, id: string, lock = false) {
    const rows: Session[] = await m.query(
      `SELECT * FROM vet.solicitud_firma WHERE organizacion_id=$1 AND id=$2${lock ? ' FOR UPDATE' : ''}`,
      [a.organizationId, id],
    );
    if (!rows[0]) throw new NotFoundException();
    return rows[0];
  }
  cancel(identity: Identity, org: string, id: string, etag: string) {
    const version = expectedVersion(etag);
    return this.access.run(identity, org, async (m, a) => {
      const s = await this.session(m, a, id);
      await this.target(
        m,
        a,
        s.revision_id ? 'historia' : 'consentimiento',
        (s.revision_id ?? s.consentimiento_id)!,
        true,
      );
      const current = await this.session(m, a, id, true);
      if (current.estado === 'cancelada') return this.publicRow(current);
      if (current.version !== version)
        throw new HttpException('La solicitud cambió', 412);
      if (current.estado !== 'pendiente')
        throw new ConflictException('Firma ya recibida');
      await m.query(
        "UPDATE vet.solicitud_firma SET estado='cancelada' WHERE organizacion_id=$1 AND id=$2",
        [org, id],
      );
      return this.publicRow(await this.session(m, a, id));
    });
  }
  private async capability<T>(
    token: string,
    operation: (m: EntityManager, a: Access, id: string) => Promise<T>,
  ) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token ?? ''))
      throw new GoneException({
        code: 'SIGNATURE_LINK_EXPIRED',
        message: 'Enlace no disponible',
      });
    const rows: {
      id: string;
      organizacion_id: string;
      creado_por: string;
      sesion_id: string;
    }[] = await this.source.query('SELECT * FROM api.resolve_firma_token($1)', [
      digest(token),
    ]);
    const s = rows[0];
    if (!s)
      throw new GoneException({
        code: 'SIGNATURE_LINK_EXPIRED',
        message: 'Enlace vencido o cancelado',
      });
    const sessions: { platform_admin: boolean }[] = await this.source.query(
      'SELECT * FROM auth.resolve_session($1,$2)',
      [s.sesion_id, s.creado_por],
    );
    if (!sessions[0])
      throw new GoneException({
        code: 'SIGNATURE_LINK_EXPIRED',
        message: 'Sesión del operador no disponible',
      });
    return this.access.run(
      {
        issuer: 'local',
        subject: s.creado_por,
        sessionId: s.sesion_id,
        platformAdmin: sessions[0].platform_admin,
      },
      s.organizacion_id,
      (m, a) => operation(m, a, s.id),
    );
  }
  private async live(m: EntityManager, a: Access, id: string) {
    const original = await this.session(m, a, id);
    const kind = original.revision_id ? 'historia' : 'consentimiento';
    // Always lock target before session, matching create/cancel and avoiding lock inversion.
    const target = await this.target(
      m,
      a,
      kind,
      (original.revision_id ?? original.consentimiento_id)!,
      true,
    );
    const s = await this.session(m, a, id, true);
    if (
      s.estado === 'cancelada' ||
      new Date(s.vence_en).getTime() <= Date.now()
    )
      throw new GoneException({ code: 'SIGNATURE_LINK_EXPIRED' });
    if (s.estado === 'pendiente') {
      this.assertState(kind, target.row);
      if (target.row.version !== s.version_documento)
        throw new HttpException({ code: 'SIGNATURE_DOCUMENT_CHANGED' }, 412);
      const tutor = (
        await this.tutors(m, a, target.patient, target.site, true)
      ).find((t) => t.id === s.tutor_id);
      if (
        !tutor ||
        Object.entries(identityFields(tutor)).some(
          ([k, v]) => s.identidad_snapshot[k] !== v,
        )
      )
        throw new ConflictException({ code: 'SIGNATURE_TUTOR_INVALID' });
    }
    return s;
  }
  view(token: string) {
    return this.capability(token, async (m, a, id) => {
      const s = await this.live(m, a, id);
      await m.query(
        "SELECT vet.record_api_access('solicitud_firma',$1,'READ')",
        [id],
      );
      return {
        ...this.publicRow(s),
        ...(s.estado === 'pendiente'
          ? {
              title: s.documento_snapshot.title,
              lines: s.documento_snapshot.lines.filter(
                (line) =>
                  !line.startsWith('Documento:') &&
                  !line.startsWith('Esta representación Word') &&
                  !line.startsWith('Decisión:'),
              ),
              text: documentText(s.documento_snapshot.document),
              hasOriginal: !!s.documento_snapshot.originalFile,
            }
          : {}),
      };
    });
  }
  original(token: string) {
    return this.capability(token, async (m, a, id) => {
      const s = await this.live(m, a, id);
      if (s.estado !== 'pendiente' || !s.documento_snapshot.originalFile)
        throw new NotFoundException();
      const file = await this.find(
        m,
        a,
        'archivo',
        s.documento_snapshot.originalFile,
      );
      if (file.sha256 !== s.hash_documento) throw new ConflictException();
      return {
        buffer: await this.storage.clinicalContent(file, a.organizationId),
        mime: String(file.mime_detectado),
        name: 'consentimiento-original',
      };
    });
  }
  async submit(token: string, key: string, buffer?: Buffer) {
    if (!buffer?.length)
      throw new BadRequestException({ code: 'SIGNATURE_IMAGE_INVALID' });
    const hash = digest(buffer);
    return this.capability(token, async (m, a, id) => {
      const s = await this.live(m, a, id);
      if (s.estado === 'firmada') {
        if (s.envio_clave !== key || s.envio_hash !== hash)
          throw new ConflictException('La firma ya fue recibida');
        return this.publicRow(s);
      }
      const image = await signatureImage(buffer),
        date = new Date().toISOString();
      const word = await signatureWord(
        s.documento_snapshot,
        image,
        signerName(s.identidad_snapshot),
        date,
        s.hash_documento,
      );
      const picture = await this.storage.storeClinical(
        m,
        a,
        image,
        'firma-tutor.png',
        'image/png',
        'firma_tutor',
      );
      const document = await this.storage.storeClinical(
        m,
        a,
        word,
        'documento-firmado.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'documento_firmado',
      );
      if (s.consentimiento_id) {
        await m.query(
          `INSERT INTO vet.firma_consentimiento(organizacion_id,consentimiento_id,tutor_id,identidad_firmante_snapshot,firmado_en,metodo,evidencia_archivo_id,hash_documento_aceptado,creado_por,decision) VALUES($1,$2,$3,$4,$5,'presencial_digital',$6,$7,$8,'aceptado')`,
          [
            a.organizationId,
            s.consentimiento_id,
            s.tutor_id,
            JSON.stringify(s.identidad_snapshot),
            date,
            picture.id,
            s.hash_documento,
            a.userId,
          ],
        );
        await m.query(
          "UPDATE vet.consentimiento SET estado='aceptado' WHERE organizacion_id=$1 AND id=$2",
          [a.organizationId, s.consentimiento_id],
        );
      }
      await m.query(
        "UPDATE vet.solicitud_firma SET estado='firmada',imagen_archivo_id=$3,word_archivo_id=$4,firmado_en=$5,envio_clave=$6,envio_hash=$7 WHERE organizacion_id=$1 AND id=$2",
        [a.organizationId, id, picture.id, document.id, date, key, hash],
      );
      return this.publicRow(await this.session(m, a, id));
    });
  }
  download(identity: Identity, org: string, id: string, type: string) {
    if (!['image', 'word'].includes(type)) throw new NotFoundException();
    return this.access.run(identity, org, async (m, a) => {
      const s = await this.session(m, a, id);
      await this.target(
        m,
        a,
        s.revision_id ? 'historia' : 'consentimiento',
        (s.revision_id ?? s.consentimiento_id)!,
      );
      if (s.estado !== 'firmada') throw new NotFoundException();
      const file = await this.find(
        m,
        a,
        'archivo',
        String(type === 'image' ? s.imagen_archivo_id : s.word_archivo_id),
      );
      await m.query(
        "SELECT vet.record_api_access('solicitud_firma',$1,'READ')",
        [id],
      );
      return {
        buffer: await this.storage.clinicalContent(file, org),
        mime: String(file.mime_detectado),
        name: String(file.nombre_original),
      };
    });
  }
}
