import { Injectable } from '@nestjs/common';
import type { AttackEvent, Prisma } from '../generated/prisma-client/client';
import { positiveIntegerSetting } from '../flood-protection/config';

@Injectable()
export class AlertEvaluatorService {
  private readonly windowSeconds = positiveIntegerSetting('ALERT_WINDOW_SECONDS', 300);

  async evaluate(
    tx: Prisma.TransactionClient,
    event: Pick<
      AttackEvent,
      'eventId' | 'organizationId' | 'honeypotId' | 'sourceIp' | 'eventType' | 'severity'
    >,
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
    // Claim a fixed window atomically. PostgreSQL normalizes equivalent IP spellings.
    const claimed = await tx.$queryRaw<Array<{ rule_id: string }>>`
      INSERT INTO alert_windows (rule_id, honeypot_id, organization_id, source_ip, last_alert_at)
      VALUES (${rule.ruleId}::uuid, ${event.honeypotId}::uuid, ${event.organizationId}::uuid,
        host(${event.sourceIp}::inet), clock_timestamp())
      ON CONFLICT (rule_id, honeypot_id, source_ip) DO UPDATE
        SET last_alert_at = clock_timestamp()
      WHERE alert_windows.last_alert_at <= clock_timestamp() - (${this.windowSeconds}::double precision * interval '1 second')
      RETURNING rule_id
    `;
    if (!claimed.length) return;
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
