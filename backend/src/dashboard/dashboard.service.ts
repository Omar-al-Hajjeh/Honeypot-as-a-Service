import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(userId: string) {
    const [honeypots, events, unreadAlerts] = await this.prisma.$transaction([
      this.prisma.honeypot.count({ where: { userId } }),
      this.prisma.attackEvent.count({ where: { honeypot: { userId } } }),
      this.prisma.alert.count({ where: { userId, isRead: false } }),
    ]);
    return { honeypots, events, unreadAlerts };
  }
}
