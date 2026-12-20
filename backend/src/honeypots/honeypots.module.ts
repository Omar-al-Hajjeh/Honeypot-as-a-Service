import { Module } from '@nestjs/common';
import { HoneypotsController } from './honeypots.controller';
import { HoneypotsService } from './honeypots.service';

@Module({
  controllers: [HoneypotsController],
  providers: [HoneypotsService],
})
export class HoneypotsModule {}
