import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(organizationId: string) {
    return this.prisma.alert.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      include: {
        event: {
          select: {
            eventId: true,
            honeypotId: true,
            eventType: true,
            severity: true,
            timestamp: true,
          },
        },
      },
    });
  }

  async markRead(organizationId: string, alertId: string) {
    const alert = await this.prisma.alert.findFirst({
      where: { alertId, organizationId },
      select: { alertId: true },
    });
    if (!alert) throw new NotFoundException('Alert not found');
    return this.prisma.alert.update({
      where: { alertId },
      data: { isRead: true },
    });
  }
}
