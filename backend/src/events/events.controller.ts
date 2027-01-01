import {
  Body,
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrganizationRole as R } from '../generated/prisma-client/client';
import { OrganizationGuard, OrganizationRoles } from '../organizations/organization.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { EventsService } from './events.service';

@Controller('organizations/:orgId/events')
@UseGuards(JwtAuthGuard, OrganizationGuard)
@OrganizationRoles(R.ADMIN, R.MEMBER, R.VIEWER)
export class EventsController {
  constructor(private readonly events: EventsService) {}
  @Post()
  @OrganizationRoles(R.ADMIN, R.MEMBER)
  create(@Param('orgId') orgId: string, @Body() body: CreateEventDto) {
    return this.events.create(orgId, body);
  }
  @Get()
  list(
    @Param('orgId') orgId: string,
    @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit: number,
    @Query('honeypotId', new ParseUUIDPipe({ optional: true })) honeypotId?: string,
  ) {
    return this.events.findAll(orgId, limit, honeypotId);
  }
  @Get(':id')
  get(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.events.findOne(orgId, id);
  }
}
