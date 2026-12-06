import { DraftCapturesService } from './draft-captures.service';
import { Module } from '@nestjs/common';
import { ResourceAccessModule } from '../resources/resource-access.module';
import { StorageCoreModule } from '../storage/storage-core.module';
import { SignaturesController } from './signatures.controller';
import { SignaturesService } from './signatures.service';

@Module({
  imports: [ResourceAccessModule, StorageCoreModule],
  controllers: [SignaturesController],
  providers: [SignaturesService, DraftCapturesService],
})
export class SignaturesModule {}
