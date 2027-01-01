import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHoneypotDto } from './dto/create-honeypot.dto';

@Injectable()
export class HoneypotsService {
  constructor(private readonly prisma: PrismaService) {}

  findTypes() {
    return this.prisma.honeypotType.findMany({
      orderBy: { typeId: 'asc' },
      select: { typeId: true, typeName: true, description: true },
    });
  }

  async create(organizationId: string, input: CreateHoneypotDto) {
    const type = await this.prisma.honeypotType.findUnique({ where: { typeId: input.typeId } });
    if (!type) throw new NotFoundException('Honeypot type not found');
    return this.prisma.honeypot.create({
      data: {
        organizationId,
        name: input.name.trim(),
        typeId: input.typeId,
        ipAddress: input.ipAddress,
        status: 'CREATED',
        createdAt: new Date(),
      },
      select: {
        honeypotId: true,
        name: true,
        typeId: true,
        ipAddress: true,
        status: true,
        createdAt: true,
      },
    });
  }

  findAll(organizationId: string) {
    return this.prisma.honeypot.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        honeypotId: true,
        name: true,
        typeId: true,
        ipAddress: true,
        status: true,
        createdAt: true,
      },
    });
  }

  async findOne(organizationId: string, honeypotId: string) {
    const honeypot = await this.prisma.honeypot.findFirst({
      where: { honeypotId, organizationId },
      select: {
        honeypotId: true,
        name: true,
        typeId: true,
        ipAddress: true,
        status: true,
        createdAt: true,
      },
    });
    if (!honeypot) throw new NotFoundException('Honeypot not found');
    return honeypot;
  }

  async start(organizationId: string, honeypotId: string, createdByUserId: string) {
    const honeypot = await this.findOne(organizationId, honeypotId);
    if (honeypot.status === 'DEPLOYING' || honeypot.status === 'RUNNING') {
      throw new ConflictException('Honeypot is already starting or running');
    }

    return this.prisma.$transaction(async (tx) => {
      const deployment = await tx.deployment.create({
        data: {
          honeypotId,
          organizationId,
          createdByUserId,
          startTime: new Date(),
          status: 'PENDING',
        },
      });
      const updated = await tx.honeypot.update({
        where: { honeypotId },
        data: { status: 'DEPLOYING' },
        select: { honeypotId: true, name: true, status: true },
      });
      return { honeypot: updated, deployment };
    });
  }

  async stop(organizationId: string, honeypotId: string) {
    await this.findOne(organizationId, honeypotId);
    const active = await this.prisma.deployment.findFirst({
      where: { honeypotId, organizationId, status: { in: ['PENDING', 'IN_PROGRESS', 'ACTIVE'] } },
      orderBy: { startTime: 'desc' },
    });
    if (!active) throw new ConflictException('Honeypot has no active deployment');

    return this.prisma.$transaction(async (tx) => {
      const deployment = await tx.deployment.update({
        where: { deploymentId: active.deploymentId },
        data: { status: 'STOPPED', endTime: new Date() },
      });
      const honeypot = await tx.honeypot.update({
        where: { honeypotId },
        data: { status: 'STOPPED' },
        select: { honeypotId: true, name: true, status: true },
      });
      return { honeypot, deployment };
    });
  }

  async findDeployments(organizationId: string, honeypotId: string) {
    await this.findOne(organizationId, honeypotId);
    return this.prisma.deployment.findMany({
      where: { honeypotId, organizationId },
      orderBy: { startTime: 'desc' },
    });
  }
}
