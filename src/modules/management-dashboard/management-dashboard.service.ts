import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { ManagementAlert } from '../management-alerts/models/management-alert.model';
import { AutomationRule } from '../automation-engine/models/automation.model';
import { AttendanceService } from '../attendance/attendance.service';
import { WorkloadService } from '../workload/workload.service';
import { PerformanceAnalyticsService } from '../performance-analytics/performance-analytics.service';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class ManagementDashboardService {
  constructor(
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(ManagementAlert) private readonly alertModel: typeof ManagementAlert,
    @InjectModel(AutomationRule) private readonly ruleModel: typeof AutomationRule,
    private readonly attendanceService: AttendanceService,
    private readonly workloadService: WorkloadService,
    private readonly performanceService: PerformanceAnalyticsService,
    private readonly approvalsService: ApprovalsService,
  ) {}

  async getOverview(actor: AuthenticatedUser) {
    const orgId = actor.organizationId;
    const todayStr = new Date().toISOString().slice(0, 10);

    const [
      totalEmployees,
      activeProjects,
      tasks,
      attendance,
      workload,
      approvals,
      activeAlerts,
      activeRules,
      departmentWorkloads,
    ] = await Promise.all([
      this.employeeModel.count({ where: { organizationId: orgId, employmentStatus: 'active' } }),
      this.projectModel.count({ where: { organizationId: orgId, status: { [Op.notIn]: ['archived', 'cancelled'] } } }),
      this.taskModel.findAll({
        where: { organizationId: orgId },
        attributes: ['id', 'dueDate'],
        include: [{ model: TaskStatus, attributes: ['category', 'isClosed'] }],
      }),
      this.attendanceService.getOrganizationSummary(actor),
      this.workloadService.getOverview(actor),
      this.approvalsService.getInbox(actor),
      this.alertModel.count({ where: { organizationId: orgId, status: { [Op.in]: ['new', 'acknowledged', 'in_progress'] } } }),
      this.ruleModel.count({ where: { organizationId: orgId, isEnabled: true } }),
      this.workloadService.getDepartmentWorkloads(actor),
    ]);

    const nonCancelled = tasks.filter((t) => t.status?.category !== 'cancelled');
    const completedTasks = nonCancelled.filter((t) => t.status?.category === 'done').length;
    const pendingTasks = nonCancelled.filter((t) => !t.status?.isClosed).length;
    const overdueTasks = nonCancelled.filter((t) => !t.status?.isClosed && t.dueDate && t.dueDate < todayStr).length;

    return {
      summaryCards: {
        totalEmployees,
        presentToday: attendance.stats.presentCount,
        attendanceRate: attendance.stats.attendanceRate,
        activeProjects,
        completedTasks,
        pendingTasks,
        overdueTasks,
        overloadedEmployees: workload.summary.overloaded,
        pendingApprovals: approvals.counts.totalPending,
        activeAlerts,
        activeAutomationRules: activeRules,
      },
      workloadBreakdown: workload.summary,
      departmentWorkloads,
      approvalsCounts: approvals.counts,
    };
  }

  async getEmployeeAnalytics(actor: AuthenticatedUser) {
    return this.performanceService.getOrganizationOverview(actor);
  }

  async getDepartmentAnalytics(actor: AuthenticatedUser) {
    return this.workloadService.getDepartmentWorkloads(actor);
  }

  async exportOverviewCsv(actor: AuthenticatedUser): Promise<string> {
    const perf = await this.performanceService.getOrganizationOverview(actor);
    const header = 'Employee,Department,CompletedTasks,OverdueTasks,LoggedHours,PerformanceScore,GoalProgress';
    const rows = perf.employees.map(
      (e) =>
        `"${e.name}","${e.department}",${e.completedTasks},${e.overdueTasks},${e.loggedHours},${e.performanceScore ?? 'N/A'},${e.goalProgress}%`,
    );
    return [header, ...rows].join('\n');
  }
}
