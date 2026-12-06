import { PetshopMetricsService } from './petshop-metrics.service';
import { PetshopSalesService } from './petshop-sales.service';
import { SaleDto, CancelSaleDto } from './petshop.dto';
import { Body, Param, Patch, Post, Query } from '@nestjs/common';
import { PetshopCatalogService } from './petshop-catalog.service';
import { PetshopInventoryService } from './petshop-inventory.service';
import {
  ProductDto,
  UpdateProductDto,
  PetshopQueryDto,
  ReceiptDto,
  AdjustmentDto,
  ThresholdDto,
} from './petshop.dto';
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
  constructor(
    private readonly access: PetshopAccessService,
    private readonly catalog: PetshopCatalogService,
    private readonly inventory: PetshopInventoryService,
    private readonly sales: PetshopSalesService,
    private readonly metrics: PetshopMetricsService,
  ) {}
  @Get('context')
  context(
    @Req() req: AuthenticatedRequest,
    @Headers('x-organization-id') org: string,
  ) {
    return this.access.context(req.identity, uuid(org));
  }

  @Get('productos') products(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Query() q: PetshopQueryDto,
  ) {
    return this.catalog.list(r.identity, uuid(o), q);
  }
  @Get('productos/:id') product(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Param('id') id: string,
  ) {
    return this.catalog.get(r.identity, uuid(o), uuid(id));
  }
  @Post('productos')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  createProduct(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Body() b: ProductDto,
    @Headers('idempotency-key') k: string,
  ) {
    return this.catalog.create(r.identity, uuid(o), b, uuid(k));
  }
  @Patch('productos/:id')
  @ApiHeader({ name: 'If-Match', required: true })
  updateProduct(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Param('id') id: string,
    @Body() b: UpdateProductDto,
    @Headers('if-match') v: string,
  ) {
    return this.catalog.update(r.identity, uuid(o), uuid(id), b, v);
  }
  @Get('inventario') stock(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Query() q: PetshopQueryDto,
  ) {
    return this.inventory.list(r.identity, uuid(o), q);
  }
  @Patch('inventario/:sede/:producto/umbral')
  @ApiHeader({ name: 'If-Match', required: true })
  threshold(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Param('sede') s: string,
    @Param('producto') p: string,
    @Body() b: ThresholdDto,
    @Headers('if-match') v: string,
  ) {
    return this.inventory.threshold(
      r.identity,
      uuid(o),
      uuid(s),
      uuid(p),
      b,
      v,
    );
  }
  @Get('movimientos') movements(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Query() q: PetshopQueryDto,
  ) {
    return this.inventory.movements(r.identity, uuid(o), q);
  }
  @Get('entradas') receipts(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Query() q: PetshopQueryDto,
  ) {
    return this.inventory.movements(r.identity, uuid(o), q, true);
  }
  @Post('entradas')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  receive(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Body() b: ReceiptDto,
    @Headers('idempotency-key') k: string,
  ) {
    return this.inventory.receive(r.identity, uuid(o), b, uuid(k));
  }
  @Post('ajustes')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  adjust(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Body() b: AdjustmentDto,
    @Headers('idempotency-key') k: string,
  ) {
    return this.inventory.adjust(r.identity, uuid(o), b, uuid(k));
  }

  @Post('ventas')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  createSale(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Body() b: SaleDto,
    @Headers('idempotency-key') k: string,
  ) {
    return this.sales.create(r.identity, uuid(o), b, uuid(k));
  }
  @Get('ventas') salesList(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Query() q: PetshopQueryDto,
  ) {
    return this.sales.list(r.identity, uuid(o), q);
  }
  @Get('ventas/:id') sale(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Param('id') id: string,
  ) {
    return this.sales.get(r.identity, uuid(o), uuid(id));
  }
  @Post('ventas/:id/anular')
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiHeader({ name: 'If-Match', required: true })
  cancelSale(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Param('id') id: string,
    @Body() b: CancelSaleDto,
    @Headers('idempotency-key') k: string,
    @Headers('if-match') v: string,
  ) {
    return this.sales.cancel(r.identity, uuid(o), uuid(id), b, uuid(k), v);
  }

  @Get('metricas') metricsSummary(
    @Req() r: AuthenticatedRequest,
    @Headers('x-organization-id') o: string,
    @Query() q: PetshopQueryDto,
  ) {
    return this.metrics.get(r.identity, uuid(o), q);
  }
}
