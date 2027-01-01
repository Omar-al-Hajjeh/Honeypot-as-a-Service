import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertRuleDto, UpdateAlertRuleDto } from './dto/alert-rule.dto';

@Injectable()
export class AlertRulesService {
  constructor(private readonly prisma: PrismaService) {}

  private validate(name: string, eventType: string | null, severity: string | null) {
    if (!name.trim() || (eventType !== null && !eventType.trim())) {
      throw new BadRequestException('Name and event type cannot be blank');
    }
    if (!eventType && !severity) {
      throw new BadRequestException('An event type or severity is required');
    }
  }

  list(organizationId: string) {
    return this.prisma.alertRule.findMany({
      where: { organizationId, deletedAt: null },
      orderBy: [{ createdAt: 'asc' }, { ruleId: 'asc' }],
    });
  }

  create(organizationId: string, input: CreateAlertRuleDto) {
    const name = input.name.trim();
    const eventType = input.eventType?.trim() ?? null;
    const severity = input.severity ?? null;
    this.validate(name, eventType, severity);
    return this.prisma.alertRule.create({
      data: { organizationId, name, eventType, severity, enabled: input.enabled ?? true },
    });
  }

  update(organizationId: string, ruleId: string, input: UpdateAlertRuleDto) {
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ rule_id: string }>>`
        SELECT rule_id FROM alert_rules WHERE rule_id = ${ruleId}::uuid
          AND organization_id = ${organizationId}::uuid AND deleted_at IS NULL FOR UPDATE
      `;
      if (!locked.length) throw new NotFoundException('Alert rule not found');
      const current = await tx.alertRule.findUniqueOrThrow({ where: { ruleId, organizationId } });
      const name = input.name === undefined ? current.name : input.name.trim();
      const eventType =
        input.eventType === undefined ? current.eventType : (input.eventType?.trim() ?? null);
      const severity = input.severity === undefined ? current.severity : input.severity;
      this.validate(name, eventType, severity);
      return tx.alertRule.update({
        where: { ruleId, organizationId },
        data: { name, eventType, severity, enabled: input.enabled ?? current.enabled },
      });
    });
  }

  async remove(organizationId: string, ruleId: string) {
    const result = await this.prisma.alertRule.updateMany({
      where: { ruleId, organizationId, deletedAt: null },
      data: { enabled: false, deletedAt: new Date() },
    });
    if (!result.count) throw new NotFoundException('Alert rule not found');
    return { deleted: true };
  }
}
