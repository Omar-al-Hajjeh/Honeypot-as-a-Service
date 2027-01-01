import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrganizationRole as R } from '../generated/prisma-client/client';
import { OrganizationGuard, OrganizationRoles } from '../organizations/organization.guard';
import { CreateHoneypotDto } from './dto/create-honeypot.dto';
import { HoneypotsService } from './honeypots.service';

@Controller('organizations/:orgId/honeypots')
@UseGuards(JwtAuthGuard, OrganizationGuard)
@OrganizationRoles(R.ADMIN, R.MEMBER, R.VIEWER)
export class HoneypotsController {
  constructor(private readonly honeypots: HoneypotsService) {}
  @Get('types')
  types() {
    return this.honeypots.findTypes();
  }
  @Post()
  @OrganizationRoles(R.ADMIN, R.MEMBER)
  create(@Param('orgId') orgId: string, @Body() body: CreateHoneypotDto) {
    return this.honeypots.create(orgId, body);
  }
  @Get()
  list(@Param('orgId') orgId: string) {
    return this.honeypots.findAll(orgId);
  }
  @Get(':id')
  get(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.honeypots.findOne(orgId, id);
  }
  @Post(':id/start')
  @OrganizationRoles(R.ADMIN, R.MEMBER)
  start(
    @Param('orgId') orgId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.honeypots.start(orgId, id, req.user.userId);
  }
  @Post(':id/stop')
  @OrganizationRoles(R.ADMIN, R.MEMBER)
  stop(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.honeypots.stop(orgId, id);
  }
  @Get(':id/deployments')
  deployments(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.honeypots.findDeployments(orgId, id);
  }
}
