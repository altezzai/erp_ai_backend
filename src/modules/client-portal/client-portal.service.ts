import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import {
  ClientDeliverableApproval,
  ClientPermissionsPolicy,
  ClientProjectAccess,
  ClientSupportRequest,
} from './models/client-portal.model';
import { Project } from '../projects/models/project.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { Task } from '../tasks/models/task.model';
import { Customer } from '../crm/models/crm.model';
import { RequestUser } from '../../common/interfaces/request-user.interface';

const DEFAULT_CLIENT_PERMS: ClientPermissionsPolicy = {
  viewProgress: true,
  viewSelectedTasks: true,
  commentOnSharedTasks: true,
  uploadDocuments: false,
  approveDeliverables: true,
  viewInvoices: true,
  createSupportRequests: true,
};

@Injectable()
export class ClientPortalService {
  constructor(
    @InjectModel(ClientProjectAccess) private readonly accessModel: typeof ClientProjectAccess,
    @InjectModel(ClientDeliverableApproval) private readonly deliverableModel: typeof ClientDeliverableApproval,
    @InjectModel(ClientSupportRequest) private readonly supportModel: typeof ClientSupportRequest,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(ProjectMilestone) private readonly milestoneModel: typeof ProjectMilestone,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(Customer) private readonly customerModel: typeof Customer,
  ) {}

  async grantAccess(
    user: RequestUser,
    dto: { customerId: string; userId: string; projectId: string; permissions?: Partial<ClientPermissionsPolicy> },
  ) {
    const [customer, project] = await Promise.all([
      this.customerModel.findOne({ where: { id: dto.customerId, organizationId: user.organizationId } }),
      this.projectModel.findOne({ where: { id: dto.projectId, organizationId: user.organizationId } }),
    ]);
    if (!customer) throw new NotFoundException('Customer not found');
    if (!project) throw new NotFoundException('Project not found');

    const perms: ClientPermissionsPolicy = { ...DEFAULT_CLIENT_PERMS, ...(dto.permissions || {}) };
    const [access] = await this.accessModel.findOrCreate({
      where: { organizationId: user.organizationId, userId: dto.userId, projectId: dto.projectId },
      defaults: {
        organizationId: user.organizationId,
        customerId: dto.customerId,
        userId: dto.userId,
        projectId: dto.projectId,
        permissions: perms,
        isActive: true,
        createdBy: user.userId,
        updatedBy: user.userId,
      } as unknown as ClientProjectAccess,
    });
    await access.update({ permissions: perms, isActive: true, updatedBy: user.userId });
    return access;
  }

  async getDashboard(user: RequestUser) {
    const grants = await this.accessModel.findAll({
      where: { organizationId: user.organizationId, userId: user.userId, isActive: true },
      include: [
        { model: Project, attributes: ['id', 'name', 'projectKey', 'status', 'startDate', 'endDate'] },
        { model: Customer, attributes: ['id', 'name', 'code'] },
      ],
    });
    const projectIds = grants.map((g) => g.projectId);
    const [deliverables, supportRequests] = await Promise.all([
      projectIds.length > 0
        ? this.deliverableModel.findAll({
            where: { organizationId: user.organizationId, projectId: projectIds },
            order: [['createdAt', 'DESC']],
          })
        : Promise.resolve([]),
      this.supportModel.findAll({
        where: { organizationId: user.organizationId, submittedByUserId: user.userId },
        order: [['createdAt', 'DESC']],
      }),
    ]);

    return {
      assignedProjectsCount: grants.length,
      pendingDeliverables: deliverables.filter((d) => d.status === 'pending').length,
      openSupportRequests: supportRequests.filter((s) => s.status !== 'closed').length,
      projects: grants.map((g) => ({
        projectId: g.projectId,
        project: g.project,
        customer: g.customer,
        permissions: g.permissions,
      })),
      deliverables,
      supportRequests,
    };
  }

  async getClientProjects(user: RequestUser) {
    const grants = await this.accessModel.findAll({
      where: { organizationId: user.organizationId, userId: user.userId, isActive: true },
      include: [{ model: Project, attributes: ['id', 'name', 'projectKey', 'status', 'startDate', 'endDate'] }],
    });
    return grants.map((g) => ({
      projectId: g.projectId,
      project: g.project,
      permissions: g.permissions,
    }));
  }

  async getClientProjectDetail(user: RequestUser, projectId: string) {
    const grant = await this.accessModel.findOne({
      where: { organizationId: user.organizationId, userId: user.userId, projectId, isActive: true },
      include: [{ model: Project, attributes: ['id', 'name', 'projectKey', 'status', 'description', 'startDate', 'endDate'] }],
    });
    if (!grant) {
      throw new ForbiddenException('You do not have client portal access to this project');
    }

    const [milestones, tasks, deliverables] = await Promise.all([
      this.milestoneModel.findAll({
        where: { organizationId: user.organizationId, projectId },
        attributes: ['id', 'name', 'dueDate', 'status'],
        order: [['dueDate', 'ASC']],
      }),
      this.taskModel.findAll({
        where: { organizationId: user.organizationId, projectId },
        attributes: ['id', 'taskKey', 'title', 'priority', 'dueDate', 'completedAt'],
      }),
      this.deliverableModel.findAll({
        where: { organizationId: user.organizationId, projectId },
        order: [['createdAt', 'DESC']],
      }),
    ]);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => Boolean(t.completedAt)).length;
    const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Strictly sanitized client view: zero internal worklogs, HR data, private comments, or internal alerts.
    return {
      project: grant.project,
      permissions: grant.permissions,
      progress: grant.permissions.viewProgress
        ? { totalTasks, completedTasks, progressPercent }
        : null,
      milestones,
      tasks: grant.permissions.viewSelectedTasks ? tasks : [],
      deliverables,
    };
  }

  async createDeliverable(user: RequestUser, dto: { projectId: string; customerId: string; title: string; description?: string }) {
    if (!dto.projectId || !dto.customerId || !dto.title) {
      throw new BadRequestException('projectId, customerId, and title are required');
    }
    return this.deliverableModel.create({
      organizationId: user.organizationId,
      projectId: dto.projectId,
      customerId: dto.customerId,
      title: dto.title.trim(),
      description: dto.description || null,
      status: 'pending',
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as ClientDeliverableApproval);
  }

  async reviewDeliverable(
    user: RequestUser,
    deliverableId: string,
    dto: { decision: 'approved' | 'changes_requested'; feedbackNote?: string },
  ) {
    const deliverable = await this.deliverableModel.findOne({
      where: { id: deliverableId, organizationId: user.organizationId },
    });
    if (!deliverable) throw new NotFoundException('Deliverable not found');

    if (!user.isSuperAdmin && !user.permissions.includes('client_portal.manage')) {
      const grant = await this.accessModel.findOne({
        where: { organizationId: user.organizationId, userId: user.userId, projectId: deliverable.projectId, isActive: true },
      });
      if (!grant || !grant.permissions?.approveDeliverables) {
        throw new ForbiddenException('You do not have permission to approve deliverables for this project');
      }
    }

    await deliverable.update({
      status: dto.decision,
      reviewedByUserId: user.userId,
      reviewedAt: new Date(),
      feedbackNote: dto.feedbackNote || null,
      updatedBy: user.userId,
    });
    return deliverable;
  }

  async createSupportRequest(
    user: RequestUser,
    dto: { customerId?: string; projectId?: string; subject: string; description: string; priority?: any },
  ) {
    if (!dto.subject || !dto.description) {
      throw new BadRequestException('subject and description are required');
    }
    let customerId = dto.customerId;
    if (!customerId) {
      const grant = await this.accessModel.findOne({
        where: { organizationId: user.organizationId, userId: user.userId, isActive: true },
      });
      if (!grant) throw new ForbiddenException('No active client portal access found');
      if (!grant.permissions?.createSupportRequests) {
        throw new ForbiddenException('Support request creation is disabled for your account');
      }
      customerId = grant.customerId;
    }

    return this.supportModel.create({
      organizationId: user.organizationId,
      customerId,
      projectId: dto.projectId || null,
      submittedByUserId: user.userId,
      subject: dto.subject.trim(),
      description: dto.description.trim(),
      priority: dto.priority || 'medium',
      status: 'open',
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as ClientSupportRequest);
  }
}
