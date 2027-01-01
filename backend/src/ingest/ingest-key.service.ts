import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';

export function hashIngestKey(key: string): string {
  return createHash('sha256').update(key).digest('hex');
}

@Injectable()
export class IngestKeyService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireHoneypot(organizationId: string, honeypotId: string) {
    const pot = await this.prisma.honeypot.findFirst({
      where: { organizationId, honeypotId },
      select: { honeypotId: true },
    });
    if (!pot) throw new NotFoundException('Honeypot not found');
  }

  private generate() {
    const keyId = randomUUID();
    const key = `hp_${keyId}.${randomBytes(32).toString('hex')}`;
    return { key, keyId, keyHash: hashIngestKey(key) };
  }

  async create(organizationId: string, honeypotId: string) {
    await this.requireHoneypot(organizationId, honeypotId);
    const { key, keyId, keyHash } = this.generate();
    try {
      await this.prisma.honeypotIngestKey.create({ data: { keyId, keyHash, honeypotId } });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('Key exists; use rotate');
      throw error;
    }
    return { key };
  }

  async rotate(organizationId: string, honeypotId: string) {
    await this.requireHoneypot(organizationId, honeypotId);
    const { key, keyId, keyHash } = this.generate();
    const updated = await this.prisma.honeypotIngestKey.updateMany({
      where: { honeypotId },
      data: { keyId, keyHash, createdAt: new Date(), revokedAt: null },
    });
    if (!updated.count) throw new NotFoundException('Ingest key not found');
    return { key };
  }

  async revoke(organizationId: string, honeypotId: string) {
    await this.requireHoneypot(organizationId, honeypotId);
    const updated = await this.prisma.honeypotIngestKey.updateMany({
      where: { honeypotId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (!updated.count) throw new NotFoundException('Active ingest key not found');
    return { revoked: true };
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}
