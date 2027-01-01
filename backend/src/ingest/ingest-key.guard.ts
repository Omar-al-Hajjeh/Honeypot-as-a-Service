import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { hashIngestKey } from './ingest-key.service';

export interface SensorIdentity {
  keyId: string;
  honeypotId: string;
  organizationId: string;
}

@Injectable()
export class IngestKeyGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const match =
      /^Bearer (hp_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.[0-9a-f]{64})$/.exec(
        request.headers.authorization ?? '',
      );
    if (!match) throw new UnauthorizedException('Valid sensor key required');
    const record = await this.prisma.honeypotIngestKey.findUnique({
      where: { keyId: match[2] },
      select: {
        keyId: true,
        honeypotId: true,
        keyHash: true,
        revokedAt: true,
        honeypot: { select: { organizationId: true } },
      },
    });
    const supplied = Buffer.from(hashIngestKey(match[1]), 'hex');
    if (
      !record ||
      record.revokedAt ||
      !timingSafeEqual(supplied, Buffer.from(record.keyHash, 'hex'))
    ) {
      throw new UnauthorizedException('Valid sensor key required');
    }
    request.sensor = {
      keyId: record.keyId,
      honeypotId: record.honeypotId,
      organizationId: record.honeypot.organizationId,
    } satisfies SensorIdentity;
    return true;
  }
}
