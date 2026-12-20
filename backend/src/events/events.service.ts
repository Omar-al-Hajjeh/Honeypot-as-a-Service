import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, input: CreateEventDto) {
    const honeypot = await this.prisma.honeypot.findFirst({
      where: { honeypotId: input.honeypotId, userId },
      select: { honeypotId: true },
    });
    if (!honeypot) throw new NotFoundException('Honeypot not found');

    return this.prisma.attackEvent.create({
      data: {
        honeypotId: honeypot.honeypotId,
        sourceIp: input.sourceIp,
        eventType: input.eventType.trim(),
        description: input.description?.trim(),
        severity: input.severity?.trim(),
        timestamp: new Date(),
      },
    });
  }

  async findAll(userId: string, limit: number, honeypotId?: string) {
    const where = {
      honeypot: { userId },
      ...(honeypotId ? { honeypotId } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.attackEvent.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        take: Math.min(Math.max(limit, 1), 500),
      }),
      this.prisma.attackEvent.count({ where }),
    ]);
    return { items, total };
  }

  async findOne(userId: string, eventId: string) {
    const event = await this.prisma.attackEvent.findFirst({
      where: { eventId, honeypot: { userId } },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }
}
