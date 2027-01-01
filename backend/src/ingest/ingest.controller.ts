import {
  Body,
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OrganizationRole } from '../generated/prisma-client/client';
import { OrganizationGuard, OrganizationRoles } from '../organizations/organization.guard';
import { IngestKeyGuard, SensorIdentity } from './ingest-key.guard';
import { IngestKeyService } from './ingest-key.service';
import { IngestEventDto } from './ingest.dto';
import { IngestService } from './ingest.service';

@Controller('organizations/:orgId/honeypots/:id/ingest-key')
@UseGuards(JwtAuthGuard, OrganizationGuard)
@OrganizationRoles(OrganizationRole.ADMIN)
export class IngestKeysController {
  constructor(private readonly keys: IngestKeyService) {}

  @Post()
  create(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.keys.create(orgId, id);
  }

  @Post('rotate')
  rotate(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.keys.rotate(orgId, id);
  }

  @Delete()
  revoke(@Param('orgId') orgId: string, @Param('id', ParseUUIDPipe) id: string) {
    return this.keys.revoke(orgId, id);
  }
}

@Controller('ingest')
export class IngestController {
  constructor(private readonly ingest: IngestService) {}

  @Post('events')
  @UseGuards(IngestKeyGuard)
  submit(@Req() req: { sensor: SensorIdentity }, @Body() body: IngestEventDto) {
    return this.ingest.submit(req.sensor, body);
  }
}
