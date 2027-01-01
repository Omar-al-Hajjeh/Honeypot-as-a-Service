import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { IngestController, IngestKeysController } from './ingest.controller';
import { IngestKeyGuard } from './ingest-key.guard';
import { IngestKeyService } from './ingest-key.service';
import { IngestService } from './ingest.service';

@Module({
  imports: [AuthModule],
  controllers: [IngestController, IngestKeysController],
  providers: [IngestKeyGuard, IngestKeyService, IngestService],
})
export class IngestModule {}
