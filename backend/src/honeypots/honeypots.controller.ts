import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateHoneypotDto } from './dto/create-honeypot.dto';
import { HoneypotsService } from './honeypots.service';

@Controller('honeypots')
@UseGuards(JwtAuthGuard)
export class HoneypotsController {
  constructor(private readonly honeypots: HoneypotsService) {}

  @Get('types')
  findTypes() {
    return this.honeypots.findTypes();
  }

  @Post()
  create(@Req() request: { user: { userId: string } }, @Body() body: CreateHoneypotDto) {
    return this.honeypots.create(request.user.userId, body);
  }

  @Get()
  findAll(@Req() request: { user: { userId: string } }) {
    return this.honeypots.findAll(request.user.userId);
  }

  @Get(':id')
  findOne(@Req() request: { user: { userId: string } }, @Param('id', ParseUUIDPipe) id: string) {
    return this.honeypots.findOne(request.user.userId, id);
  }

  @Post(':id/start')
  start(@Req() request: { user: { userId: string } }, @Param('id', ParseUUIDPipe) id: string) {
    return this.honeypots.start(request.user.userId, id);
  }

  @Post(':id/stop')
  stop(@Req() request: { user: { userId: string } }, @Param('id', ParseUUIDPipe) id: string) {
    return this.honeypots.stop(request.user.userId, id);
  }

  @Get(':id/deployments')
  findDeployments(@Req() request: { user: { userId: string } }, @Param('id', ParseUUIDPipe) id: string) {
    return this.honeypots.findDeployments(request.user.userId, id);
  }
}
