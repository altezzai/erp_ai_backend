import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { OrganizationSubscription, SubscriptionPlan } from './models/saas.model';
import { Organization } from '../organizations/models/organization.model';
import { User } from '../users/models/user.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { AiUsageLog } from '../ai-assistant/models/ai.model';
import { SupportAccessSession } from '../audit-governance/models/audit-governance.model';
import { AuditGovernanceService } from '../audit-governance/audit-governance.service';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class PlatformAdminService {
  constructor(
    @InjectModel(SubscriptionPlan) private readonly planModel: typeof SubscriptionPlan,
    @InjectModel(OrganizationSubscription) private readonly subModel: typeof OrganizationSubscription,
    @InjectModel(Organization) private readonly orgModel: typeof Organization,
    @InjectModel(User) private readonly userModel: typeof User,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(AiUsageLog) private readonly aiUsageModel: typeof AiUsageLog,
    @InjectModel(SupportAccessSession) private readonly supportSessionModel: typeof SupportAccessSession,
    private readonly auditService: AuditGovernanceService,
  ) {}

  listPlans() {
    return this.planModel.findAll({ order: [['monthlyPrice', 'ASC']] });
  }

  createPlan(dto: Record<string, any>) {
    if (!dto.code || !dto.name) throw new BadRequestException('code and name are required');
    return this.planModel.create({
      code: String(dto.code).toLowerCase().trim(),
      name: String(dto.name).trim(),
      monthlyPrice: Number(dto.monthlyPrice || 0),
      yearlyPrice: Number(dto.yearlyPrice || 0),
      limits: dto.limits || {
        maxEmployees: 50,
        maxProjects: 20,
        maxStorageMb: 10000,
        aiMonthlyTokens: 200000,
        maxIntegrations: 5,
      },
      features: dto.features || {
        clientPortal: true,
        advancedAnalytics: true,
        automation: true,
        aiAssistant: true,
      },
      isActive: true,
    } as unknown as SubscriptionPlan);
  }

  async listOrganizations() {
    const orgs = await this.orgModel.findAll({
      attributes: ['id', 'name', 'code', 'status', 'createdAt'],
      order: [['createdAt', 'DESC']],
    });
    return Promise.all(
      orgs.map(async (org) => {
        const [sub, employeeCount, projectCount] = await Promise.all([
          this.subModel.findOne({
            where: { organizationId: org.id },
            include: [{ model: SubscriptionPlan }],
            order: [['createdAt', 'DESC']],
          }),
          this.employeeModel.count({ where: { organizationId: org.id } }),
          this.projectModel.count({ where: { organizationId: org.id } }),
        ]);
        return {
          ...org.toJSON(),
          subscription: sub,
          usage: { employeeCount, projectCount },
        };
      }),
    );
  }

  async listSubscriptions() {
    return this.subModel.findAll({
      include: [
        { model: Organization, attributes: ['id', 'name', 'code', 'status'] },
        { model: SubscriptionPlan },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  async getPlatformUsageSummary() {
    const [totalOrganizations, totalUsers, subs, aiLogs] = await Promise.all([
      this.orgModel.count(),
      this.userModel.count(),
      this.subModel.findAll({ include: [{ model: SubscriptionPlan }] }),
      this.aiUsageModel.findAll({ attributes: ['promptTokens', 'completionTokens'] }),
    ]);

    const activeSubscriptions = subs.filter((s) => s.status === 'active').length;
    const trialOrganizations = subs.filter((s) => s.status === 'trial').length;
    const suspendedOrganizations = subs.filter((s) => s.status === 'suspended').length;
    const monthlyRecurringRevenue = subs
      .filter((s) => s.status === 'active')
      .reduce((sum, s) => sum + Number(s.plan?.monthlyPrice || 0), 0);
    const totalAiTokens = aiLogs.reduce((s, l) => s + l.promptTokens + l.completionTokens, 0);

    return {
      totalOrganizations,
      activeSubscriptions,
      trialOrganizations,
      suspendedOrganizations,
      totalUsers,
      monthlyRecurringRevenue: Math.round(monthlyRecurringRevenue * 100) / 100,
      totalAiTokens,
    };
  }

  async updateOrganizationStatus(user: RequestUser, orgId: string, status: 'active' | 'inactive') {
    const org = await this.orgModel.findByPk(orgId);
    if (!org) throw new NotFoundException('Organization not found');
    await org.update({ status, updatedBy: user.userId });
    await this.auditService.record({
      organizationId: org.id,
      userId: user.userId,
      eventType: 'platform.organization_status_changed',
      entityType: 'organization',
      entityId: org.id,
      summary: `Platform admin set organization ${org.code} status to ${status}`,
    });
    return org;
  }

  async requestSupportAccess(user: RequestUser, dto: { organizationId: string; reason: string; durationHours?: number }) {
    if (!dto.organizationId || !dto.reason) {
      throw new BadRequestException('organizationId and explicit reason are required');
    }
    const hours = Math.min(24, Math.max(1, Number(dto.durationHours || 4)));
    const session = await this.supportSessionModel.create({
      organizationId: dto.organizationId,
      platformAdminUserId: user.userId,
      reason: dto.reason.trim(),
      expiresAt: new Date(Date.now() + hours * 3600000),
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as SupportAccessSession);

    await this.auditService.record({
      organizationId: dto.organizationId,
      userId: user.userId,
      eventType: 'platform.support_access_requested',
      entityType: 'support_access_session',
      entityId: session.id,
      summary: `Audited support access requested for ${hours}h: ${dto.reason.trim()}`,
    });
    return session;
  }
}
