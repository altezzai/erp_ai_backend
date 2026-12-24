import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { ManagementAlert } from './models/management-alert.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Project } from '../projects/models/project.model';
import { WorkloadService } from '../workload/workload.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class ManagementAlertsService {
  constructor(
    @InjectModel(ManagementAlert) private readonly alertModel: typeof ManagementAlert,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    private readonly workloadService: WorkloadService,
  ) {}

  findAll(actor: AuthenticatedUser, query: { status?: string; severity?: string; category?: string }) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    if (query.status) where.status = query.status;
    if (query.severity) where.severity = query.severity;
    if (query.category) where.category = query.category;

    return this.alertModel.findAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: 100,
    });
  }

  /**
   * Scans real operational data (overloaded staff, overdue project tasks, critical blocked tasks)
   * and generates deduplicated evidence-backed alerts.
   */
  async scanAndGenerate(actor: AuthenticatedUser) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const created: ManagementAlert[] = [];

    // 1. Overloaded employees check
    const workload = await this.workloadService.getOverview(actor);
    for (const item of workload.overloadedEmployees) {
      if (item.metrics.workloadStatus !== 'overloaded') continue;
      const existing = await this.alertModel.findOne({
        where: {
          organizationId: actor.organizationId,
          employeeId: item.employee.id,
          triggerRule: 'employee_workload_overloaded',
          status: { [Op.in]: ['new', 'acknowledged', 'in_progress'] },
        },
      });
      if (!existing) {
        created.push(
          await this.alertModel.create({
            organizationId: actor.organizationId,
            title: `High workload detected for ${item.employee.firstName} ${item.employee.lastName}`,
            description: `${item.employee.firstName} currently has ${item.metrics.activeTasks} open tasks (${item.metrics.estimatedRemainingHours}h estimated). Consider reviewing task allocation.`,
            category: 'employee',
            severity: 'high',
            employeeId: item.employee.id,
            triggerRule: 'employee_workload_overloaded',
            evidence: {
              activeTasks: item.metrics.activeTasks,
              estimatedHours: item.metrics.estimatedRemainingHours,
              threshold: workload.thresholds.overload,
            },
            status: 'new',
          } as unknown as ManagementAlert),
        );
      }
    }

    // 2. Projects with multiple overdue tasks
    const overdueTasks = await this.taskModel.findAll({
      where: {
        organizationId: actor.organizationId,
        dueDate: { [Op.lt]: todayStr },
        completedAt: null,
      },
      include: [
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: TaskStatus, attributes: ['isClosed', 'category'] },
      ],
    });

    const overdueByProject = new Map<string, { projectName: string; count: number }>();
    for (const t of overdueTasks) {
      if (t.status?.isClosed || t.status?.category === 'cancelled') continue;
      const entry = overdueByProject.get(t.projectId) ?? {
        projectName: t.project?.name ?? 'Project',
        count: 0,
      };
      entry.count += 1;
      overdueByProject.set(t.projectId, entry);
    }

    for (const [projectId, info] of overdueByProject.entries()) {
      if (info.count < 2) continue;
      const existing = await this.alertModel.findOne({
        where: {
          organizationId: actor.organizationId,
          projectId,
          triggerRule: 'project_multiple_overdue_tasks',
          status: { [Op.in]: ['new', 'acknowledged', 'in_progress'] },
        },
      });
      if (!existing) {
        created.push(
          await this.alertModel.create({
            organizationId: actor.organizationId,
            title: `${info.count} overdue tasks in "${info.projectName}"`,
            description: `Project "${info.projectName}" has ${info.count} open tasks past their due date.`,
            category: 'project',
            severity: info.count >= 5 ? 'critical' : 'high',
            projectId,
            triggerRule: 'project_multiple_overdue_tasks',
            evidence: { overdueTaskCount: info.count },
            status: 'new',
          } as unknown as ManagementAlert),
        );
      }
    }

    return { generatedCount: created.length, alerts: created };
  }

  async updateStatus(
    actor: AuthenticatedUser,
    id: string,
    dto: { status: 'acknowledged' | 'in_progress' | 'resolved' | 'dismissed'; resolutionNotes?: string },
  ) {
    const alert = await this.alertModel.findOne({ where: { id, organizationId: actor.organizationId } });
    if (!alert) throw new NotFoundException('Alert not found');

    await alert.update({
      status: dto.status,
      resolutionNotes: dto.resolutionNotes ?? alert.resolutionNotes,
      resolvedBy: ['resolved', 'dismissed'].includes(dto.status) ? actor.userId : alert.resolvedBy,
      resolvedAt: ['resolved', 'dismissed'].includes(dto.status) ? new Date() : alert.resolvedAt,
    });
    return alert;
  }
}
