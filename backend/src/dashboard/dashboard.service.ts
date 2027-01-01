import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(organizationId: string) {
    const [honeypots, events, unreadAlerts] = await this.prisma.$transaction([
      this.prisma.honeypot.count({ where: { organizationId } }),
      this.prisma.attackEvent.count({ where: { honeypot: { organizationId } } }),
      this.prisma.alert.count({ where: { organizationId, isRead: false } }),
    ]);
    return { honeypots, events, unreadAlerts };
  }
}
