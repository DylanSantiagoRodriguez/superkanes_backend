import { Controller, Get, Headers, Req, UseFilters } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/auth.guard';
import { DatabaseErrorFilter } from '../../resources/database-error.filter';
import { uuid } from '../../resources/resource-validation';
import { PetshopAccessService } from './petshop-access.service';

@ApiTags('petshop')
@ApiBearerAuth()
@ApiHeader({ name: 'X-Organization-Id', required: true })
@UseFilters(DatabaseErrorFilter)
@Controller('petshop')
export class PetshopController {
  constructor(private readonly access: PetshopAccessService) {}
  @Get('context')
  context(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
  ) {
    return this.access.context(req.identity, uuid(org));
  }
}
