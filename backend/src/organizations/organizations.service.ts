import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { OrganizationRole } from '../generated/prisma-client/client';
import { PrismaService } from '../prisma/prisma.service';

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  create(userId: string, name: string) {
    if (!name.trim()) throw new BadRequestException('Organization name is required');
    return this.prisma.organization.create({
      data: {
        name: name.trim(),
        memberships: { create: { userId, role: OrganizationRole.ADMIN } },
      },
    });
  }

  findAll(userId: string) {
    return this.prisma.membership.findMany({
      where: { userId },
      include: { organization: true },
    });
  }

  findOne(orgId: string) {
    return this.prisma.organization.findUniqueOrThrow({ where: { organizationId: orgId } });
  }

  members(orgId: string) {
    return this.prisma.membership.findMany({
      where: { organizationId: orgId },
      include: { user: { select: { userId: true, name: true, email: true } } },
    });
  }

  async invite(orgId: string, userId: string, email: string, role: OrganizationRole) {
    const token = randomBytes(32).toString('hex');
    const normalized = email.trim().toLowerCase();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const invitation = await this.prisma.invitation.create({
      data: {
        organizationId: orgId,
        invitedByUserId: userId,
        email: normalized,
        role,
        tokenHash: digest(token),
        expiresAt,
      },
      select: { invitationId: true, email: true, role: true, expiresAt: true },
    });
    return { ...invitation, token };
  }

  async accept(userId: string, token: string) {
    return this.prisma.$transaction(async (tx) => {
      const invitation = await tx.invitation.findUnique({ where: { tokenHash: digest(token) } });
      const user = await tx.user.findUnique({ where: { userId }, select: { email: true } });
      if (
        !invitation ||
        !user ||
        invitation.email !== user.email.toLowerCase() ||
        invitation.acceptedAt ||
        invitation.expiresAt <= new Date()
      ) {
        throw new BadRequestException('Invalid or expired invitation');
      }
      const existing = await tx.membership.findUnique({
        where: { organizationId_userId: { organizationId: invitation.organizationId, userId } },
      });
      if (existing) throw new ConflictException('Already a member');
      const claimed = await tx.invitation.updateMany({
        where: {
          invitationId: invitation.invitationId,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        data: { acceptedAt: new Date() },
      });
      if (claimed.count !== 1) throw new ConflictException('Invitation already used');
      return tx.membership.create({
        data: { organizationId: invitation.organizationId, userId, role: invitation.role },
      });
    });
  }

  async changeMember(orgId: string, userId: string, role?: OrganizationRole) {
    return this.prisma.$transaction(async (tx) => {
      // Serialize membership changes within an organization to protect the last admin.
      await tx.$queryRaw`SELECT organization_id FROM organizations WHERE organization_id = ${orgId}::uuid FOR UPDATE`;
      const key = { organizationId: orgId, userId };
      const member = await tx.membership.findUnique({ where: { organizationId_userId: key } });
      if (!member) throw new NotFoundException('Member not found');
      if (member.role === OrganizationRole.ADMIN && role !== OrganizationRole.ADMIN) {
        const admins = await tx.membership.count({
          where: { organizationId: orgId, role: OrganizationRole.ADMIN },
        });
        if (admins <= 1) throw new ConflictException('Organization must retain an administrator');
      }
      return role
        ? tx.membership.update({ where: { organizationId_userId: key }, data: { role } })
        : tx.membership.delete({ where: { organizationId_userId: key } });
    });
  }
}
