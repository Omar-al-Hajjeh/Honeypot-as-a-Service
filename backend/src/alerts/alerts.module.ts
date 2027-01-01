import { Module } from '@nestjs/common';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';
import { AlertRulesController } from './alert-rules.controller';
import { AlertRulesService } from './alert-rules.service';
import { AlertEvaluatorService } from './alert-evaluator.service';

@Module({
  controllers: [AlertsController, AlertRulesController],
  providers: [AlertsService, AlertRulesService, AlertEvaluatorService],
  exports: [AlertEvaluatorService],
})
export class AlertsModule {}
