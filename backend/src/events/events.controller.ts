import { Body, Controller, DefaultValuePipe, Get, Param, ParseIntPipe, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { EventsService } from './events.service';

@Controller('events')
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Post()
  create(@Req() request: { user: { userId: string } }, @Body() body: CreateEventDto) {
    return this.events.create(request.user.userId, body);
  }

  @Get()
  findAll(
    @Req() request: { user: { userId: string } },
    @Query('limit', new DefaultValuePipe(100), ParseIntPipe) limit: number,
    @Query('honeypotId') honeypotId?: string,
  ) {
    return this.events.findAll(request.user.userId, limit, honeypotId);
  }

  @Get(':id')
  findOne(@Req() request: { user: { userId: string } }, @Param('id', ParseUUIDPipe) id: string) {
    return this.events.findOne(request.user.userId, id);
  }
}
