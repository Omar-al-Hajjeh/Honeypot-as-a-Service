import { Controller, Get, Param, ParseUUIDPipe, Patch, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AlertsService } from './alerts.service';

@Controller('alerts')
@UseGuards(JwtAuthGuard)
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  findAll(@Req() request: { user: { userId: string } }) {
    return this.alerts.findAll(request.user.userId);
  }

  @Patch(':id/read')
  markRead(@Req() request: { user: { userId: string } }, @Param('id', ParseUUIDPipe) id: string) {
    return this.alerts.markRead(request.user.userId, id);
  }
}
