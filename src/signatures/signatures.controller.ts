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
  constructor(private readonly service: SignaturesService) {}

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
