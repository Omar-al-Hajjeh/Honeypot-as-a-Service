import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(organizationId: string, page: number, limit: number) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.alert.findMany({
        where: { organizationId },
        orderBy: [{ createdAt: 'desc' }, { alertId: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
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
      }),
      this.prisma.alert.count({ where: { organizationId } }),
    ]);
    return { items, total, page, limit };
  }

  async markRead(organizationId: string, alertId: string) {
    await this.prisma.alert.updateMany({
      where: { alertId, organizationId, readAt: null },
      data: { isRead: true, readAt: new Date() },
    });
    const alert = await this.prisma.alert.findFirst({
      where: { alertId, organizationId },
    });
    if (!alert) throw new NotFoundException('Alert not found');
    return alert;
  }
}
