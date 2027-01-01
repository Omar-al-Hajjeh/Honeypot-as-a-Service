import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrganizationRole as R } from '../generated/prisma-client/client';
import { OrganizationGuard, OrganizationRoles } from '../organizations/organization.guard';
import { AlertRulesService } from './alert-rules.service';
import { CreateAlertRuleDto, UpdateAlertRuleDto } from './dto/alert-rule.dto';

@Controller('organizations/:orgId/alert-rules')
@UseGuards(JwtAuthGuard, OrganizationGuard)
@OrganizationRoles(R.ADMIN, R.MEMBER, R.VIEWER)
export class AlertRulesController {
  constructor(private readonly rules: AlertRulesService) {}

  @Get()
  list(@Param('orgId') orgId: string) {
    return this.rules.list(orgId);
  }

  @Post()
  @OrganizationRoles(R.ADMIN)
  create(@Param('orgId') orgId: string, @Body() body: CreateAlertRuleDto) {
    return this.rules.create(orgId, body);
  }

  @Patch(':id')
  @OrganizationRoles(R.ADMIN)
  update(
    @Param('orgId') orgId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateAlertRuleDto,
  ) {
    return this.rules.update(orgId, id, body);
  }

  @Delete(':id')
  @OrganizationRoles(R.ADMIN)
  remove(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.rules.remove(orgId, id);
  }
}
