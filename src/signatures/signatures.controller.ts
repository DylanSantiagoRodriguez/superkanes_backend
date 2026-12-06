import { DraftCapturesService } from './draft-captures.service';
import {
  CaptureDto,
  CaptureContextDto,
  AttachCaptureDto,
} from './draft-capture';
import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseFilters,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { IsUUID } from 'class-validator';
import type { Response } from 'express';
import { type AuthenticatedRequest, Public } from '../auth/auth.guard';
import { DatabaseErrorFilter } from '../resources/database-error.filter';
import { uuid } from '../resources/resource-validation';
import { SignaturesService } from './signatures.service';

class CreateSignatureDto {
  @IsUUID() tutor_id!: string;
}
function stream(
  data: { buffer: Buffer; mime: string; name: string },
  res: Response,
) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return new StreamableFile(data.buffer, {
    type: data.mime,
    length: data.buffer.length,
    disposition: `attachment; filename*=UTF-8''${encodeURIComponent(data.name)}`,
  });
}

@Controller('signatures')
@UseFilters(DatabaseErrorFilter)
export class SignaturesController {
  constructor(
    private readonly service: SignaturesService,
    private readonly captures: DraftCapturesService,
  ) {}

  @Post('captures/options')
  @Header('Cache-Control', 'private, no-store')
  captureOptions(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Body() dto: CaptureContextDto,
  ) {
    return this.captures.options(req.identity, uuid(org), dto);
  }
  @Post('captures')
  @Header('Cache-Control', 'private, no-store')
  captureCreate(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Headers('idempotency-key') key: string,
    @Body() dto: CaptureDto,
  ) {
    return this.captures.create(req.identity, uuid(org), dto, uuid(key));
  }
  @Get('captures/:id')
  @Header('Cache-Control', 'private, no-store')
  captureStatus(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Param('id') id: string,
  ) {
    return this.captures.status(req.identity, uuid(org), uuid(id));
  }
  @Post('captures/:id/cancel')
  captureCancel(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Param('id') id: string,
  ) {
    return this.captures.cancel(req.identity, uuid(org), uuid(id));
  }
  @Post('captures/:id/attach')
  @Header('Cache-Control', 'private, no-store')
  captureAttach(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Param('id') id: string,
    @Headers('if-match') etag: string,
    @Body() dto: AttachCaptureDto,
  ) {
    return this.captures.attach(
      req.identity,
      uuid(org),
      uuid(id),
      dto.revision_id,
      etag,
    );
  }
  @Get('captures/:id/image')
  async captureImage(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    return stream(
      await this.captures.image(req.identity, uuid(org), uuid(id)),
      res,
    );
  }
  @Public()
  @Get('public/capture-view')
  @Header('Cache-Control', 'no-store')
  captureView(@Headers('x-signature-token') token: string) {
    return this.captures.view(token);
  }
  @Public()
  @Post('public/capture-submit')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  captureSubmit(
    @Headers('x-signature-token') token: string,
    @Headers('idempotency-key') key: string,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    return this.captures.submit(token, uuid(key), file?.buffer);
  }

  @Public()
  @Get('public/view')
  @Header('Cache-Control', 'no-store')
  view(@Headers('x-signature-token') token: string) {
    return this.service.view(token);
  }

  @Public()
  @Get('public/document')
  async original(
    @Headers('x-signature-token') token: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    return stream(await this.service.original(token), res);
  }

  @Public()
  @Post('public/submit')
  @Header('Cache-Control', 'no-store')
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  submit(
    @Headers('x-signature-token') token: string,
    @Headers('idempotency-key') key: string,
    @UploadedFile() file?: { buffer: Buffer },
  ) {
    return this.service.submit(token, uuid(key), file?.buffer);
  }

  @Get('targets/:kind/:id')
  @Header('Cache-Control', 'private, no-store')
  list(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Param('kind') kind: string,
    @Param('id') id: string,
  ) {
    return this.service.list(req.identity, uuid(org), kind, uuid(id));
  }

  @Post('targets/:kind/:id')
  @Header('Cache-Control', 'private, no-store')
  create(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Param('kind') kind: string,
    @Param('id') id: string,
    @Body() dto: CreateSignatureDto,
    @Headers('idempotency-key') key: string,
    @Headers('if-match') etag: string,
  ) {
    return this.service.create(
      req.identity,
      uuid(org),
      kind,
      uuid(id),
      dto.tutor_id,
      uuid(key),
      etag,
    );
  }

  @Post('sessions/:id/cancel')
  @HttpCode(200)
  @Header('Cache-Control', 'private, no-store')
  cancel(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Param('id') id: string,
    @Headers('if-match') etag: string,
  ) {
    return this.service.cancel(req.identity, uuid(org), uuid(id), etag);
  }

  @Get('sessions/:id/:type')
  async content(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
    @Param('id') id: string,
    @Param('type') type: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    return stream(
      await this.service.download(req.identity, uuid(org), uuid(id), type),
      res,
    );
  }
}
