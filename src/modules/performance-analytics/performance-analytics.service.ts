import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Task } from '../tasks/models/task.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskHistory } from '../task-history/models/task-history.model';
import { TaskComment } from '../task-comments/models/task-comment.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { EmployeeGoal } from '../employee-goals/models/employee-goal.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { Organization } from '../organizations/models/organization.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

export interface PerformanceWeights {
  taskCompletion: number;
  onTimeDelivery: number;
  workQuality: number;
  goalAchievement: number;
  collaboration: number;
}

@Injectable()
export class PerformanceAnalyticsService {
  constructor(
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Department) private readonly departmentModel: typeof Department,
    @InjectModel(TaskAssignee) private readonly taskAssigneeModel: typeof TaskAssignee,
    @InjectModel(TaskHistory) private readonly historyModel: typeof TaskHistory,
    @InjectModel(TaskComment) private readonly commentModel: typeof TaskComment,
    @InjectModel(Worklog) private readonly worklogModel: typeof Worklog,
    @InjectModel(EmployeeGoal) private readonly goalModel: typeof EmployeeGoal,
    @InjectModel(AttendanceRecord) private readonly attendanceModel: typeof AttendanceRecord,
    @InjectModel(Organization) private readonly orgModel: typeof Organization,
  ) {}

  /**
   * Transparent, configurable performance score formula.
   * Returns `insufficientData: true` when sample size is too small instead of misleading scores.
   */
  computeTransparentScore(
    metrics: {
      totalTasks: number;
      completedTasks: number;
      onTimeTasks: number;
      tasksWithDueDate: number;
      reopenedCount: number;
      avgGoalProgress: number | null;
      collaborationEvents: number;
    },
    weights: PerformanceWeights = {
      taskCompletion: 25,
      onTimeDelivery: 20,
      workQuality: 25,
      goalAchievement: 20,
      collaboration: 10,
    },
  ) {
    if (metrics.totalTasks < 2 && metrics.avgGoalProgress === null) {
      return {
        insufficientData: true,
        score: null,
        weights,
        explanation: 'Insufficient task or goal sample size (< 2 tasks) to compute a fair score.',
      };
    }

    const completionRate = metrics.totalTasks > 0 ? (metrics.completedTasks / metrics.totalTasks) * 100 : 0;
    const onTimeRate =
      metrics.tasksWithDueDate > 0 ? (metrics.onTimeTasks / metrics.tasksWithDueDate) * 100 : completionRate;
    const qualityRate =
      metrics.completedTasks > 0
        ? Math.max(0, 100 - (metrics.reopenedCount / Math.max(1, metrics.completedTasks)) * 100)
        : 100;
    const goalScore = metrics.avgGoalProgress ?? completionRate;
    const collabScore = Math.min(100, metrics.collaborationEvents * 10);

    const totalWeight =
      weights.taskCompletion +
      weights.onTimeDelivery +
      weights.workQuality +
      weights.goalAchievement +
      weights.collaboration;

    const weighted =
      (completionRate * weights.taskCompletion +
        onTimeRate * weights.onTimeDelivery +
        qualityRate * weights.workQuality +
        goalScore * weights.goalAchievement +
        collabScore * weights.collaboration) /
      Math.max(1, totalWeight);

    return {
      insufficientData: false,
      score: Math.round(weighted),
      weights,
      breakdown: {
        completionRate: Math.round(completionRate),
        onTimeRate: Math.round(onTimeRate),
        qualityRate: Math.round(qualityRate),
        goalScore: Math.round(goalScore),
        collaborationScore: Math.round(collabScore),
      },
      explanation:
        'Computed transparently from non-cancelled tasks, due-date adherence, reopen rate, goal progress, and collaboration activity.',
    };
  }

  async getEmployeeIntelligence(actor: AuthenticatedUser, employeeId: string) {
    const emp = await this.employeeModel.findOne({
      where: { id: employeeId, organizationId: actor.organizationId },
      include: [{ model: Department, attributes: ['id', 'name', 'code'] }],
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const org = await this.orgModel.findByPk(actor.organizationId);
    const weights = (org?.settings?.performanceWeights as PerformanceWeights | undefined) ?? {
      taskCompletion: 25,
      onTimeDelivery: 20,
      workQuality: 25,
      goalAchievement: 20,
      collaboration: 10,
    };

    const todayStr = new Date().toISOString().slice(0, 10);
    const [assignments, worklogs, goals, attendance, commentsCount] = await Promise.all([
      this.taskAssigneeModel.findAll({
        where: { organizationId: actor.organizationId, employeeId: emp.id },
        include: [{ model: Task, include: [{ model: TaskStatus }] }],
      }),
      this.worklogModel.findAll({
        where: { organizationId: actor.organizationId, employeeId: emp.id },
        attributes: ['durationMinutes', 'isBillable'],
      }),
      this.goalModel.findAll({
        where: { organizationId: actor.organizationId, employeeId: emp.id },
      }),
      this.attendanceModel.findAll({
        where: { organizationId: actor.organizationId, employeeId: emp.id },
        order: [['attendanceDate', 'DESC']],
        limit: 30,
      }),
      emp.userId
        ? this.commentModel.count({ where: { organizationId: actor.organizationId, authorUserId: emp.userId } })
        : Promise.resolve(0),
    ]);

    const nonCancelled = assignments
      .map((a) => a.task)
      .filter((t): t is Task => Boolean(t) && t.status?.category !== 'cancelled');

    const completedTasks = nonCancelled.filter((t) => t.status?.category === 'done');
    const openTasks = nonCancelled.filter((t) => !t.status?.isClosed);
    const overdueTasks = openTasks.filter((t) => t.dueDate && t.dueDate < todayStr);
    const blockedTasks = openTasks.filter((t) => t.status?.category === 'blocked');

    const tasksWithDueDate = completedTasks.filter((t) => Boolean(t.dueDate));
    const onTimeTasks = tasksWithDueDate.filter(
      (t) => t.completedAt && t.completedAt.toISOString().slice(0, 10) <= t.dueDate!,
    );

    const taskIds = nonCancelled.map((t) => t.id);
    const reopenedCount =
      taskIds.length > 0
        ? await this.historyModel.count({
            where: {
              organizationId: actor.organizationId,
              taskId: { [Op.in]: taskIds },
              newValue: 'Reopened',
            },
          })
        : 0;

    const avgGoalProgress =
      goals.length > 0
        ? Math.round(goals.reduce((s, g) => s + g.progressPercent, 0) / goals.length)
        : null;

    const performance = this.computeTransparentScore(
      {
        totalTasks: nonCancelled.length,
        completedTasks: completedTasks.length,
        onTimeTasks: onTimeTasks.length,
        tasksWithDueDate: tasksWithDueDate.length,
        reopenedCount,
        avgGoalProgress,
        collaborationEvents: commentsCount,
      },
      weights,
    );

    const loggedHours = Number((worklogs.reduce((s, w) => s + w.durationMinutes, 0) / 60).toFixed(1));
    const estimatedHours = Number(nonCancelled.reduce((s, t) => s + (t.estimatedHours ?? 0), 0).toFixed(1));

    const presentDays = attendance.filter((a) => ['present', 'late', 'wfh', 'half_day'].includes(a.status)).length;
    const leaveDays = attendance.filter((a) => a.status === 'on_leave').length;
    const lateDays = attendance.filter((a) => a.isLate).length;

    // Explainable, evidence-backed Productivity Insights (zero invasive monitoring)
    const insights: Array<{ type: string; severity: 'info' | 'warning'; message: string; evidence: Record<string, unknown> }> = [];
    if (overdueTasks.length >= 2) {
      insights.push({
        type: 'approaching_deadlines',
        severity: 'warning',
        message: `${emp.firstName} currently has ${overdueTasks.length} overdue open tasks that may need reprioritization or support.`,
        evidence: { overdueCount: overdueTasks.length },
      });
    }
    if (blockedTasks.length >= 1) {
      insights.push({
        type: 'external_blockers',
        severity: 'info',
        message: `${blockedTasks.length} task(s) are currently blocked; performance metrics do not penalize unresolved blockers.`,
        evidence: { blockedCount: blockedTasks.length },
      });
    }
    if (openTasks.length >= 8) {
      insights.push({
        type: 'high_workload',
        severity: 'warning',
        message: `Active workload (${openTasks.length} open tasks) exceeds recommended focus threshold.`,
        evidence: { openTasks: openTasks.length },
      });
    }

    return {
      employee: emp,
      workSummary: {
        totalAssignedTasks: nonCancelled.length,
        completedTasks: completedTasks.length,
        inProgressTasks: openTasks.filter((t) => t.status?.category === 'in_progress').length,
        pendingTasks: openTasks.length,
        overdueTasks: overdueTasks.length,
        blockedTasks: blockedTasks.length,
        loggedHours,
        estimatedHours,
      },
      performance,
      attendanceSummary: {
        sampleDays: attendance.length,
        presentDays,
        leaveDays,
        lateDays,
        attendancePercent: attendance.length > 0 ? Math.round((presentDays / attendance.length) * 100) : 0,
      },
      goalsSummary: {
        totalGoals: goals.length,
        completedGoals: goals.filter((g) => g.status === 'completed').length,
        averageProgress: avgGoalProgress ?? 0,
      },
      insights,
    };
  }

  async getOrganizationOverview(actor: AuthenticatedUser) {
    const employees = await this.employeeModel.findAll({
      where: { organizationId: actor.organizationId, employmentStatus: 'active' },
      include: [{ model: Department, attributes: ['id', 'name'] }],
      limit: 50,
    });

    const profiles = await Promise.all(
      employees.map((e) => this.getEmployeeIntelligence(actor, e.id)),
    );

    const scored = profiles.filter((p) => !p.performance.insufficientData && p.performance.score !== null);
    const averageScore =
      scored.length > 0
        ? Math.round(scored.reduce((s, p) => s + (p.performance.score ?? 0), 0) / scored.length)
        : null;

    return {
      sampleSize: employees.length,
      scoredEmployeeCount: scored.length,
      averagePerformanceScore: averageScore,
      employees: profiles.map((p) => ({
        employeeId: p.employee.id,
        name: `${p.employee.firstName} ${p.employee.lastName}`,
        department: p.employee.department?.name ?? 'Unassigned',
        completedTasks: p.workSummary.completedTasks,
        overdueTasks: p.workSummary.overdueTasks,
        loggedHours: p.workSummary.loggedHours,
        performanceScore: p.performance.score,
        insufficientData: p.performance.insufficientData,
        goalProgress: p.goalsSummary.averageProgress,
      })),
    };
  }
}
