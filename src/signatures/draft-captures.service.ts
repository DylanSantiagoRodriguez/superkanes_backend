import {
  BadRequestException,
  ConflictException,
  GoneException,
  HttpException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Identity } from '../auth/token.service';
import { documentText } from '../storage/clinical-document-files';
import { SignaturesService } from './signatures.service';
import {
  CaptureDto,
  CaptureContextDto,
  canonical,
  captureDocument,
} from './draft-capture';
import { digest, signatureImage } from './signature-document';

type Capture = {
  id: string;
  org: string;
  identity: Identity;
  context: CaptureContextDto;
  tutor: string;
  tutorIdentity: string;
  content: string;
  tokenHash: string;
  key: string;
  request: string;
  expires: number;
  lines: string[];
  text: string;
  name: string;
  png?: Buffer;
  uploadKey?: string;
  uploadHash?: string;
  uploading?: Promise<void>;
  target?: string;
  attaching?: Promise<unknown>;
};
@Injectable()
export class DraftCapturesService implements OnModuleDestroy {
  private readonly captures = new Map<string, Capture>();
  private readonly timer = setInterval(() => this.prune(), 60000).unref();
  constructor(private readonly signatures: SignaturesService) {}
  onModuleDestroy() {
    clearInterval(this.timer);
    this.captures.clear();
  }
  private prune() {
    for (const [id, c] of this.captures)
      if (c.expires <= Date.now()) this.captures.delete(id);
  }
  private get(id: string) {
    this.prune();
    const c = this.captures.get(id);
    if (!c)
      throw new GoneException('Captura vencida. Solicita una firma nueva.');
    return c;
  }
  private own(identity: Identity, org: string, id: string) {
    const c = this.get(id);
    if (
      c.org !== org ||
      c.identity.subject !== identity.subject ||
      c.identity.sessionId !== identity.sessionId
    )
      throw new NotFoundException();
    return c;
  }
  private public(token: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token ?? '')) throw new GoneException();
    this.prune();
    const hash = digest(token);
    const c = [...this.captures.values()].find((c) => c.tokenHash === hash);
    if (!c) throw new GoneException('Captura vencida');
    return c;
  }
  private async live(c: Capture) {
    const context = await this.signatures.captureContext(
      c.identity,
      c.org,
      c.context,
    );
    this.get(c.id);
    const tutor = context.tutors.find((t) => t.id === c.tutor);
    if (!tutor || this.tutorIdentity(tutor) !== c.tutorIdentity)
      throw new ConflictException('Tutor sin autorización vigente');
    return context;
  }
  private tutorIdentity(t: Record<string, unknown>) {
    return canonical(
      Object.fromEntries(
        [
          'id',
          'nombres',
          'apellidos',
          'pais_documento',
          'tipo_documento',
          'numero_documento',
        ].map((k) => [k, t[k] ?? null]),
      ),
    );
  }
  private result(c: Capture) {
    return {
      id: c.id,
      estado: c.png ? 'firmada' : 'pendiente',
      version: 1,
      tutor: c.name,
      vence_en: new Date(c.expires).toISOString(),
      captura: true,
    };
  }
  async options(identity: Identity, org: string, context: CaptureContextDto) {
    const data = await this.signatures.captureContext(identity, org, context);
    return {
      tutors: data.tutors.map((t) => ({
        id: t.id,
        nombre: `${String(t.nombres)} ${String(t.apellidos)}`,
      })),
    };
  }
  async create(identity: Identity, org: string, dto: CaptureDto, key: string) {
    if (!dto.draft) throw new BadRequestException('Documento requerido');
    this.prune();
    const context = await this.signatures.captureContext(identity, org, dto);
    const tutor = context.tutors.find((t) => t.id === dto.tutor_id);
    if (!tutor) throw new ConflictException('Tutor sin autorización vigente');
    const content = canonical(captureDocument({ ...dto.draft }));
    const request = canonical(dto);
    const existing = [...this.captures.values()].find(
      (c) =>
        c.org === org &&
        c.identity.subject === identity.subject &&
        c.identity.sessionId === identity.sessionId &&
        c.key === key,
    );
    if (existing) {
      if (existing.request !== request)
        throw new ConflictException('Idempotency-Key ya utilizada');
      return {
        ...this.result(existing),
        token: this.signatures.captureToken(existing.id),
      };
    }
    if (
      this.captures.size >= 100 ||
      [...this.captures.values()].filter(
        (c) => c.identity.subject === identity.subject,
      ).length >= 5
    )
      throw new HttpException(
        'Demasiadas capturas pendientes; cancela una o espera su vencimiento',
        429,
      );
    const id = randomUUID(),
      token = this.signatures.captureToken(id);
    const c: Capture = {
      id,
      org,
      identity: context.identity,
      context: {
        mascota_id: String(context.patient.id),
        sede_id: String(context.site.id),
        revision_id: dto.revision_id,
        atencion_id: dto.atencion_id,
      },
      tutor: dto.tutor_id,
      tutorIdentity: this.tutorIdentity(tutor),
      content,
      tokenHash: digest(token),
      key,
      request,
      expires: Date.now() + 600000,
      name: `${String(tutor.nombres)} ${String(tutor.apellidos)}`,
      lines: [
        `Paciente: ${String(context.patient.nombre)}`,
        `Sede: ${String(context.site.nombre)}`,
        ...Object.entries(captureDocument({ ...dto.draft }))
          .filter(([k]) => k !== 'documento')
          .map(
            ([k, v]) => `${k}: ${typeof v === 'string' ? v : 'No registrado'}`,
          ),
      ],
      text: documentText(dto.draft.documento),
    };
    this.captures.set(id, c);
    return { ...this.result(c), token };
  }
  async view(token: string) {
    const c = this.public(token);
    await this.live(c);
    return {
      ...this.result(c),
      title: 'Historia pendiente de guardar',
      lines: c.lines,
      text: c.text,
    };
  }
  async status(identity: Identity, org: string, id: string) {
    const c = this.own(identity, org, id);
    await this.live(c);
    return this.result(c);
  }
  cancel(identity: Identity, org: string, id: string) {
    const c = this.own(identity, org, id);
    if (c.attaching) throw new ConflictException('Asociando firma');
    this.captures.delete(c.id);
    return { cancelada: true };
  }
  async image(identity: Identity, org: string, id: string) {
    const c = this.own(identity, org, id);
    await this.live(c);
    if (!c.png) throw new NotFoundException();
    return { buffer: c.png, mime: 'image/png', name: 'firma-pendiente.png' };
  }
  async submit(token: string, key: string, buffer?: Buffer) {
    const c = this.public(token);
    await this.live(c);
    if (!buffer) throw new BadRequestException();
    const hash = digest(buffer);
    if (c.uploading) await c.uploading;
    if (c.png) {
      if (c.uploadKey !== key || c.uploadHash !== hash)
        throw new ConflictException('Firma ya recibida');
      return this.result(c);
    }
    c.uploading = (async () => {
      const png = await signatureImage(buffer);
      await this.live(c);
      this.get(c.id);
      c.png = png;
      c.uploadKey = key;
      c.uploadHash = hash;
    })();
    try {
      await c.uploading;
    } finally {
      c.uploading = undefined;
    }
    return this.result(c);
  }
  async attach(
    identity: Identity,
    org: string,
    id: string,
    revisionId: string,
    etag: string,
  ) {
    const c = this.own(identity, org, id);
    const context = await this.live(c);
    if (!c.png) throw new ConflictException('Aún no se recibió la firma');
    if (
      (c.context.revision_id && c.context.revision_id !== revisionId) ||
      (c.target && c.target !== revisionId)
    )
      throw new ConflictException('Captura vinculada a otro documento');
    if (c.attaching) return c.attaching;
    c.target = revisionId;
    c.attaching = (async () => {
      await this.signatures.verifyCapturedDocument(
        context.identity,
        org,
        revisionId,
        String(context.patient.id),
        String(context.site.id),
        c.content,
        c.context.atencion_id,
      );
      const s = await this.signatures.create(
        context.identity,
        org,
        'historia',
        revisionId,
        c.tutor,
        c.id,
        etag,
      );
      return this.signatures.submit(s.token, c.id, c.png);
    })();
    try {
      return await c.attaching;
    } finally {
      c.attaching = undefined;
    }
  }
}
