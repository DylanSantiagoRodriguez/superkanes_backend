import { PetshopMetricsService } from './petshop-metrics.service';
import { PetshopSalesService } from './petshop-sales.service';
import { PetshopCatalogService } from './petshop-catalog.service';
import { PetshopInventoryService } from './petshop-inventory.service';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceAccessModule } from '../../resources/resource-access.module';
import { petshopEntities } from './entities/petshop.entities';
import { PetshopAccessService } from './petshop-access.service';
import { PetshopController } from './petshop.controller';

@Module({
  imports: [ResourceAccessModule, TypeOrmModule.forFeature(petshopEntities)],
  providers: [
    PetshopAccessService,
    PetshopCatalogService,
    PetshopInventoryService,
    PetshopSalesService,
    PetshopMetricsService,
  ],
  controllers: [PetshopController],
})
export class PetshopModule {}
