import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { EmployeeReport } from './models/employee-report.model';
import { Employee } from '../employees/models/employee.model';
import { Task } from '../tasks/models/task.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class EmployeeReportsService {
  constructor(
    @InjectModel(EmployeeReport) private readonly reportModel: typeof EmployeeReport,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(TaskAssignee) private readonly taskAssigneeModel: typeof TaskAssignee,
    @InjectModel(Worklog) private readonly worklogModel: typeof Worklog,
    private readonly notificationsService: NotificationsService,
  ) {}

  async findAll(actor: AuthenticatedUser, query: { reportType?: string; employeeId?: string; status?: string }) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    const canReview = actor.isSuperAdmin || actor.permissions.includes('reports.review');

    if (!canReview) {
      const emp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
      });
      if (!emp) return [];
      where.employeeId = emp.id;
    } else if (query.employeeId) {
      where.employeeId = query.employeeId;
    }

    if (query.reportType) where.reportType = query.reportType;
    if (query.status) where.status = query.status;

    return this.reportModel.findAll({
      where,
      include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName', 'employeeCode', 'profilePhotoUrl'] }],
      order: [['reportDate', 'DESC'], ['createdAt', 'DESC']],
      limit: 100,
    });
  }

  async generateWeeklyDraft(actor: AuthenticatedUser) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!emp) throw new BadRequestException('Employee profile required');

    const weekAgo = new Date(Date.now() - 7 * 86400000);
    const weekAgoStr = weekAgo.toISOString().slice(0, 10);

    const [assignments, logs] = await Promise.all([
      this.taskAssigneeModel.findAll({
        where: { organizationId: actor.organizationId, employeeId: emp.id },
        include: [{ model: Task, include: [{ model: TaskStatus }] }],
      }),
      this.worklogModel.findAll({
        where: {
          organizationId: actor.organizationId,
          employeeId: emp.id,
          workDate: { [Op.gte]: weekAgoStr },
        },
      }),
    ]);

    const tasks = assignments.map((a) => a.task).filter(Boolean);
    const completed = tasks.filter((t) => t.completedAt && t.completedAt >= weekAgo);
    const inProgress = tasks.filter((t) => t.status?.category === 'in_progress' || t.status?.category === 'review');
    const blocked = tasks.filter((t) => t.status?.category === 'blocked');
    const loggedHours = (logs.reduce((s, l) => s + l.durationMinutes, 0) / 60).toFixed(1);

    return {
      reportDate: new Date().toISOString().slice(0, 10),
      completedSummary:
        completed.map((t) => `• ${t.taskKey}: ${t.title}`).join('\n') || 'No tasks marked completed this week.',
      inProgressSummary:
        inProgress.map((t) => `• ${t.taskKey}: ${t.title}`).join('\n') || 'No tasks currently in progress.',
      blockersSummary:
        blocked.map((t) => `• ${t.taskKey}: ${t.title}`).join('\n') || 'No blockers.',
      loggedHoursThisWeek: Number(loggedHours),
      linkedTaskIds: [...completed, ...inProgress].map((t) => t.id),
    };
  }

  async submitReport(
    actor: AuthenticatedUser,
    reportType: 'daily' | 'weekly',
    dto: {
      reportDate?: string;
      completedSummary?: string;
      inProgressSummary?: string;
      pendingSummary?: string;
      blockersSummary?: string;
      nextPlanSummary?: string;
      linkedTaskIds?: string[];
    },
  ) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!emp) throw new BadRequestException('Employee profile required');

    return this.reportModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      reportType,
      reportDate: dto.reportDate ?? new Date().toISOString().slice(0, 10),
      completedSummary: dto.completedSummary ?? null,
      inProgressSummary: dto.inProgressSummary ?? null,
      pendingSummary: dto.pendingSummary ?? null,
      blockersSummary: dto.blockersSummary ?? null,
      nextPlanSummary: dto.nextPlanSummary ?? null,
      linkedTaskIds: dto.linkedTaskIds ?? [],
      status: 'submitted',
    } as EmployeeReport);
  }

  async reviewReport(
    actor: AuthenticatedUser,
    id: string,
    dto: { status: 'reviewed' | 'changes_requested'; managerFeedback?: string },
  ) {
    const report = await this.reportModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [{ model: Employee }],
    });
    if (!report) throw new NotFoundException('Report not found');

    await report.update({
      status: dto.status,
      reviewedBy: actor.userId,
      reviewedAt: new Date(),
      managerFeedback: dto.managerFeedback ?? null,
    });

    if (report.employee?.userId) {
      await this.notificationsService.create({
        organizationId: actor.organizationId,
        userId: report.employee.userId,
        title: `${report.reportType === 'daily' ? 'Daily' : 'Weekly'} report ${dto.status.replace('_', ' ')}`,
        message: dto.managerFeedback || `Your ${report.reportType} report for ${report.reportDate} was reviewed.`,
        type: dto.status === 'reviewed' ? 'success' : 'warning',
        link: '/employee-reports',
      });
    }

    return report;
  }
}
