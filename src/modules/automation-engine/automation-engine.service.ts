import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import {
  AutomationAction,
  AutomationCondition,
  AutomationExecution,
  AutomationRule,
} from './models/automation.model';
import { ManagementAlert } from '../management-alerts/models/management-alert.model';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class AutomationEngineService {
  constructor(
    @InjectModel(AutomationRule) private readonly ruleModel: typeof AutomationRule,
    @InjectModel(AutomationExecution) private readonly execModel: typeof AutomationExecution,
    @InjectModel(ManagementAlert) private readonly alertModel: typeof ManagementAlert,
    private readonly notificationsService: NotificationsService,
  ) {}

  evaluateConditions(
    conditions: AutomationCondition[],
    payload: Record<string, unknown>,
  ): boolean {
    if (!conditions || conditions.length === 0) return true;
    return conditions.every((c) => {
      const actual = payload[c.field];
      switch (c.operator) {
        case 'eq': return actual === c.value;
        case 'neq': return actual !== c.value;
        case 'gt': return Number(actual) > Number(c.value);
        case 'gte': return Number(actual) >= Number(c.value);
        case 'lt': return Number(actual) < Number(c.value);
        case 'lte': return Number(actual) <= Number(c.value);
        case 'contains': return String(actual ?? '').toLowerCase().includes(String(c.value).toLowerCase());
        default: return false;
      }
    });
  }

  findAll(organizationId: string) {
    return this.ruleModel.findAll({ where: { organizationId }, order: [['createdAt', 'DESC']] });
  }

  create(
    actor: AuthenticatedUser,
    dto: {
      name: string;
      description?: string;
      triggerEvent: string;
      conditions?: AutomationCondition[];
      actions?: AutomationAction[];
      isEnabled?: boolean;
    },
  ) {
    return this.ruleModel.create({
      organizationId: actor.organizationId,
      name: dto.name.trim(),
      description: dto.description ?? null,
      triggerEvent: dto.triggerEvent,
      conditions: dto.conditions ?? [],
      actions: dto.actions ?? [],
      isEnabled: dto.isEnabled ?? true,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as AutomationRule);
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: Partial<{
      name: string;
      description: string;
      triggerEvent: string;
      conditions: AutomationCondition[];
      actions: AutomationAction[];
      isEnabled: boolean;
    }>,
  ) {
    const rule = await this.ruleModel.findOne({ where: { id, organizationId: actor.organizationId } });
    if (!rule) throw new NotFoundException('Automation rule not found');
    await rule.update({ ...dto, updatedBy: actor.userId });
    return rule;
  }

  async testRule(
    actor: AuthenticatedUser,
    id: string,
    samplePayload: Record<string, unknown> = {},
  ) {
    const rule = await this.ruleModel.findOne({ where: { id, organizationId: actor.organizationId } });
    if (!rule) throw new NotFoundException('Automation rule not found');

    const matched = this.evaluateConditions(rule.conditions ?? [], samplePayload);
    const exec = await this.execModel.create({
      organizationId: actor.organizationId,
      ruleId: rule.id,
      triggerPayload: samplePayload,
      status: 'dry_run',
      resultSummary: matched
        ? `Dry-run matched all conditions. Would execute ${rule.actions.length} action(s).`
        : 'Dry-run did not match conditions; no actions would fire.',
      executedAt: new Date(),
    } as AutomationExecution);

    return { matched, execution: exec };
  }

  async executeEvent(
    organizationId: string,
    triggerEvent: string,
    payload: Record<string, unknown>,
    actorUserId?: string,
  ) {
    const rules = await this.ruleModel.findAll({
      where: { organizationId, triggerEvent, isEnabled: true },
    });

    for (const rule of rules) {
      const matched = this.evaluateConditions(rule.conditions ?? [], payload);
      if (!matched) {
        await this.execModel.create({
          organizationId,
          ruleId: rule.id,
          triggerPayload: payload,
          status: 'skipped',
          resultSummary: 'Conditions did not match payload',
          executedAt: new Date(),
        } as AutomationExecution);
        continue;
      }

      for (const action of rule.actions ?? []) {
        if (action.type === 'create_alert') {
          await this.alertModel.create({
            organizationId,
            title: action.title || `Automation: ${rule.name}`,
            description: action.message || `Triggered by event "${triggerEvent}"`,
            category: action.category ?? 'management',
            severity: action.severity ?? 'medium',
            triggerRule: `automation:${rule.id}`,
            evidence: payload,
            status: 'new',
          } as ManagementAlert);
        } else if (action.type === 'send_notification' && actorUserId) {
          await this.notificationsService.create({
            organizationId,
            userId: actorUserId,
            title: action.title || rule.name,
            message: action.message || `Automation rule "${rule.name}" executed.`,
            type: 'info',
          });
        }
      }

      await rule.update({
        executionCount: rule.executionCount + 1,
        lastExecutedAt: new Date(),
      });
      await this.execModel.create({
        organizationId,
        ruleId: rule.id,
        triggerPayload: payload,
        status: 'success',
        resultSummary: `Executed ${rule.actions.length} action(s)`,
        executedAt: new Date(),
      } as AutomationExecution);
    }
  }

  getExecutions(organizationId: string, ruleId: string) {
    return this.execModel.findAll({
      where: { organizationId, ruleId },
      order: [['executedAt', 'DESC']],
      limit: 50,
    });
  }
}
