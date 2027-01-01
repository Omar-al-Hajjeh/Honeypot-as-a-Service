import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrganizationRole } from '../generated/prisma-client/client';
import { OrganizationGuard, OrganizationRoles } from './organization.guard';
import {
  AcceptInvitationDto,
  CreateOrganizationDto,
  InviteMemberDto,
  UpdateMemberDto,
} from './organization.dto';
import { OrganizationsService } from './organizations.service';

@Controller('organizations')
@UseGuards(JwtAuthGuard)
@OrganizationRoles(OrganizationRole.ADMIN, OrganizationRole.MEMBER, OrganizationRole.VIEWER)
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post()
  create(@Req() req: { user: { userId: string } }, @Body() body: CreateOrganizationDto) {
    return this.organizations.create(req.user.userId, body.name);
  }

  @Get()
  list(@Req() req: { user: { userId: string } }) {
    return this.organizations.findAll(req.user.userId);
  }

  @Get(':orgId')
  @UseGuards(OrganizationGuard)
  get(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.organizations.findOne(orgId);
  }

  @Get(':orgId/members')
  @UseGuards(OrganizationGuard)
  @OrganizationRoles(OrganizationRole.ADMIN)
  members(@Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.organizations.members(orgId);
  }

  @Post(':orgId/invitations')
  @UseGuards(OrganizationGuard)
  @OrganizationRoles(OrganizationRole.ADMIN)
  invite(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Req() req: { user: { userId: string } },
    @Body() body: InviteMemberDto,
  ) {
    return this.organizations.invite(orgId, req.user.userId, body.email, body.role);
  }

  @Patch(':orgId/members/:userId')
  @UseGuards(OrganizationGuard)
  @OrganizationRoles(OrganizationRole.ADMIN)
  update(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: UpdateMemberDto,
  ) {
    return this.organizations.changeMember(orgId, userId, body.role);
  }

  @Delete(':orgId/members/:userId')
  @UseGuards(OrganizationGuard)
  @OrganizationRoles(OrganizationRole.ADMIN)
  remove(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.organizations.changeMember(orgId, userId);
  }
}

@Controller('invitations')
@UseGuards(JwtAuthGuard)
export class InvitationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Post('accept')
  accept(@Req() req: { user: { userId: string } }, @Body() body: AcceptInvitationDto) {
    return this.organizations.accept(req.user.userId, body.token);
  }
}
