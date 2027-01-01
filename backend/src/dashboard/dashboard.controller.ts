import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrganizationRole as R } from '../generated/prisma-client/client';
import { OrganizationGuard, OrganizationRoles } from '../organizations/organization.guard';
import { DashboardService } from './dashboard.service';

@Controller('organizations/:orgId/dashboard')
@UseGuards(JwtAuthGuard, OrganizationGuard)
@OrganizationRoles(R.ADMIN, R.MEMBER, R.VIEWER)
export class DashboardController {
  constructor(private readonly dashboard: DashboardService) {}
  @Get('overview')
  overview(@Param('orgId') orgId: string) {
    return this.dashboard.getOverview(orgId);
  }
}
