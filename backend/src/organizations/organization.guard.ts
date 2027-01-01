import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { isUUID } from 'class-validator';
import { OrganizationRole } from '../generated/prisma-client/client';
import { PrismaService } from '../prisma/prisma.service';

const ROLES = 'organization_roles';
export const OrganizationRoles = (...roles: OrganizationRole[]) => SetMetadata(ROLES, roles);

@Injectable()
export class OrganizationGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const organizationId = request.params.orgId;
    if (!isUUID(organizationId)) throw new BadRequestException('Invalid organization ID');
    const membership = await this.prisma.membership.findUnique({
      where: { organizationId_userId: { organizationId, userId: request.user.userId } },
    });
    const roles = this.reflector.getAllAndOverride<OrganizationRole[]>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!membership || !roles?.includes(membership.role)) {
      throw new ForbiddenException('Organization access denied');
    }
    return true;
  }
}
