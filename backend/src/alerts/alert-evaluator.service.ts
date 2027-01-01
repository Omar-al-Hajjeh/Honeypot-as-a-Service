import { Injectable } from '@nestjs/common';
import type { AttackEvent, Prisma } from '../generated/prisma-client/client';

@Injectable()
export class AlertEvaluatorService {
  async evaluate(
    tx: Prisma.TransactionClient,
    event: Pick<AttackEvent, 'eventId' | 'organizationId' | 'eventType' | 'severity'>,
  ) {
    const rule = await tx.alertRule.findFirst({
      where: {
        organizationId: event.organizationId,
        enabled: true,
        deletedAt: null,
        AND: [
          { OR: [{ eventType: null }, { eventType: event.eventType }] },
          { OR: [{ severity: null }, { severity: event.severity }] },
        ],
      },
      orderBy: [{ createdAt: 'asc' }, { ruleId: 'asc' }],
    });
    if (!rule) return;
    await tx.alert.createMany({
      data: {
        organizationId: event.organizationId,
        eventId: event.eventId,
        ruleId: rule.ruleId,
        ruleName: rule.name,
        ruleCondition: { eventType: rule.eventType, severity: rule.severity },
        message: `${rule.name} matched ${event.eventType}`,
        severity: event.severity,
        isRead: false,
        createdAt: new Date(),
      },
      skipDuplicates: true,
    });
  }
}
