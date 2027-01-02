import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SensorIdentity } from './ingest-key.guard';
import { isUniqueViolation } from './ingest-key.service';
import { IngestEventDto } from './ingest.dto';
import { AlertEvaluatorService } from '../alerts/alert-evaluator.service';
import { severityForEventType } from './event-severity';
import { IngestRateLimiter } from './ingest-rate-limiter';

@Injectable()
export class IngestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly alerts: AlertEvaluatorService,
    private readonly rateLimiter: IngestRateLimiter,
  ) {}

  async submit(sensor: SensorIdentity, input: IngestEventDto) {
    const eventType = input.eventType.trim();
    try {
      const event = await this.prisma.$transaction(async (tx) => {
        // Serialize acceptance with key rotation and revocation.
        const active = await tx.$queryRaw<Array<{ key_id: string }>>`
          SELECT key_id FROM honeypot_ingest_keys
          WHERE key_id = ${sensor.keyId}::uuid AND revoked_at IS NULL FOR SHARE
        `;
        if (!active.length) throw new UnauthorizedException('Valid sensor key required');
        await this.rateLimiter.consume(tx, sensor.keyId);
        // Count retries too, without rolling back the rate bucket on a duplicate.
        const existing = await tx.attackEvent.findUnique({
          where: {
            honeypotId_externalEventId: {
              honeypotId: sensor.honeypotId,
              externalEventId: input.externalEventId,
            },
          },
          select: { eventId: true },
        });
        if (existing) return { eventId: existing.eventId, duplicate: true };
        const event = await tx.attackEvent.create({
          data: {
            honeypotId: sensor.honeypotId,
            organizationId: sensor.organizationId,
            externalEventId: input.externalEventId,
            sourceIp: input.sourceIp,
            eventType,
            timestamp: new Date(input.timestamp),
            description: input.description?.trim(),
            severity: severityForEventType(eventType),
          },
        });
        await this.alerts.evaluate(tx, event);
        return { eventId: event.eventId, duplicate: false };
      });
      return event;
    } catch (error) {
      if (isUniqueViolation(error)) {
        const existing = await this.prisma.attackEvent.findUnique({
          where: {
            honeypotId_externalEventId: {
              honeypotId: sensor.honeypotId,
              externalEventId: input.externalEventId,
            },
          },
          select: { eventId: true },
        });
        if (existing) return { eventId: existing.eventId, duplicate: true };
      }
      throw error;
    }
  }
}
