import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { AlertEvaluatorService } from '../alerts/alert-evaluator.service';

@Injectable()
export class EventsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertEvaluatorService,
  ) {}

  async create(organizationId: string, input: CreateEventDto) {
    const honeypot = await this.prisma.honeypot.findFirst({
      where: { honeypotId: input.honeypotId, organizationId },
      select: { honeypotId: true },
    });
    if (!honeypot) throw new NotFoundException('Honeypot not found');

    return this.prisma.$transaction(async (tx) => {
      const event = await tx.attackEvent.create({
        data: {
          honeypotId: honeypot.honeypotId,
          organizationId,
          sourceIp: input.sourceIp,
          eventType: input.eventType.trim(),
          description: input.description?.trim(),
          severity: input.severity?.trim(),
          timestamp: new Date(),
        },
      });
      await this.alerts.evaluate(tx, event);
      return event;
    });
  }

  async findAll(organizationId: string, limit: number, honeypotId?: string) {
    const where = {
      honeypot: { organizationId },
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

  async findOne(organizationId: string, eventId: string) {
    const event = await this.prisma.attackEvent.findFirst({
      where: { eventId, honeypot: { organizationId } },
    });
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }
}
