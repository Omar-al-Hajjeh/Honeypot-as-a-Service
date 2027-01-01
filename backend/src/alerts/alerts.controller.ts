import { Controller, Get, Param, ParseUUIDPipe, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrganizationRole as R } from '../generated/prisma-client/client';
import { OrganizationGuard, OrganizationRoles } from '../organizations/organization.guard';
import { AlertsService } from './alerts.service';

@Controller('organizations/:orgId/alerts')
@UseGuards(JwtAuthGuard, OrganizationGuard)
@OrganizationRoles(R.ADMIN, R.MEMBER, R.VIEWER)
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}
  @Get()
  list(@Param('orgId') orgId: string) {
    return this.alerts.findAll(orgId);
  }
  @Patch(':id/read')
  @OrganizationRoles(R.ADMIN, R.MEMBER)
  read(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.alerts.markRead(orgId, id);
  }
}
