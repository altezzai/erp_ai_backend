import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { Task } from '../tasks/models/task.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { Organization } from '../organizations/models/organization.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

export type WorkloadStatus = 'underutilized' | 'balanced' | 'high_workload' | 'overloaded';

@Injectable()
export class WorkloadService {
  constructor(
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Department) private readonly departmentModel: typeof Department,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskAssignee) private readonly taskAssigneeModel: typeof TaskAssignee,
    @InjectModel(Worklog) private readonly worklogModel: typeof Worklog,
    @InjectModel(Organization) private readonly orgModel: typeof Organization,
  ) {}

  classifyWorkload(
    activeTasks: number,
    estimatedHours: number,
    thresholds = { low: 2, high: 6, overload: 8, overloadHours: 40 },
  ): WorkloadStatus {
    if (activeTasks >= thresholds.overload || estimatedHours >= thresholds.overloadHours) {
      return 'overloaded';
    }
    if (activeTasks >= thresholds.high || estimatedHours >= thresholds.overloadHours * 0.75) {
      return 'high_workload';
    }
    if (activeTasks <= thresholds.low && estimatedHours <= 8) {
      return 'underutilized';
    }
    return 'balanced';
  }

  async getEmployeeWorkloads(actor: AuthenticatedUser, departmentId?: string) {
    const org = await this.orgModel.findByPk(actor.organizationId);
    const cfg = (org?.settings?.workloadThresholds as Record<string, number> | undefined) ?? {};
    const thresholds = {
      low: cfg.low ?? 2,
      high: cfg.high ?? 6,
      overload: cfg.overload ?? 8,
      overloadHours: cfg.overloadHours ?? 40,
    };

    const empWhere: Record<string, unknown> = {
      organizationId: actor.organizationId,
      employmentStatus: 'active',
    };
    if (departmentId) empWhere.departmentId = departmentId;

    const employees = await this.employeeModel.findAll({
      where: empWhere,
      include: [
        { model: Department, attributes: ['id', 'name', 'code'] },
        { model: Designation, attributes: ['id', 'name'] },
      ],
      order: [['firstName', 'ASC']],
    });

    const empIds = employees.map((e) => e.id);
    if (empIds.length === 0) return { thresholds, employees: [] };

    const todayStr = new Date().toISOString().slice(0, 10);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

    const [assignments, worklogs] = await Promise.all([
      this.taskAssigneeModel.findAll({
        where: { organizationId: actor.organizationId, employeeId: { [Op.in]: empIds } },
        include: [
          {
            model: Task,
            include: [{ model: TaskStatus, attributes: ['category', 'isClosed'] }],
          },
        ],
      }),
      this.worklogModel.findAll({
        where: {
          organizationId: actor.organizationId,
          employeeId: { [Op.in]: empIds },
          workDate: { [Op.gte]: thirtyDaysAgo },
        },
        attributes: ['employeeId', 'durationMinutes'],
      }),
    ]);

    const loggedByEmp = new Map<string, number>();
    for (const w of worklogs) {
      loggedByEmp.set(w.employeeId, (loggedByEmp.get(w.employeeId) ?? 0) + w.durationMinutes);
    }

    const result = employees.map((emp) => {
      const empTasks = assignments
        .filter((a) => a.employeeId === emp.id && a.task && a.task.status?.category !== 'cancelled')
        .map((a) => a.task);

      const openTasks = empTasks.filter((t) => !t.status?.isClosed);
      const activeTasks = openTasks.length;
      const overdueTasks = openTasks.filter((t) => t.dueDate && t.dueDate < todayStr).length;
      const highPriorityTasks = openTasks.filter((t) => t.priority === 'high' || t.priority === 'highest').length;
      const estimatedHours = Number(openTasks.reduce((s, t) => s + (t.estimatedHours ?? 0), 0).toFixed(1));
      const loggedHours30d = Number(((loggedByEmp.get(emp.id) ?? 0) / 60).toFixed(1));
      const status = this.classifyWorkload(activeTasks, estimatedHours, thresholds);

      return {
        employee: {
          id: emp.id,
          employeeCode: emp.employeeCode,
          firstName: emp.firstName,
          lastName: emp.lastName,
          email: emp.email,
          profilePhotoUrl: emp.profilePhotoUrl,
          department: emp.department,
          designation: emp.designation,
        },
        metrics: {
          totalAssignedTasks: empTasks.length,
          activeTasks,
          overdueTasks,
          highPriorityTasks,
          estimatedRemainingHours: estimatedHours,
          loggedHours30d,
          workloadStatus: status,
          utilizationPercent: Math.min(150, Math.round((Math.max(activeTasks * 5, estimatedHours) / thresholds.overloadHours) * 100)),
        },
      };
    });

    return { thresholds, employees: result };
  }

  async getOverview(actor: AuthenticatedUser) {
    const { thresholds, employees } = await this.getEmployeeWorkloads(actor);
    const counts = { underutilized: 0, balanced: 0, high_workload: 0, overloaded: 0 };
    for (const e of employees) {
      counts[e.metrics.workloadStatus] += 1;
    }

    return {
      thresholds,
      summary: {
        totalActiveEmployees: employees.length,
        ...counts,
      },
      overloadedEmployees: employees.filter((e) => e.metrics.workloadStatus === 'overloaded' || e.metrics.workloadStatus === 'high_workload'),
      availableEmployees: employees.filter((e) => e.metrics.workloadStatus === 'underutilized' || e.metrics.workloadStatus === 'balanced'),
      employees,
    };
  }

  async getDepartmentWorkloads(actor: AuthenticatedUser) {
    const [{ employees }, departments] = await Promise.all([
      this.getEmployeeWorkloads(actor),
      this.departmentModel.findAll({ where: { organizationId: actor.organizationId } }),
    ]);

    return departments.map((dept) => {
      const members = employees.filter((e) => e.employee.department?.id === dept.id);
      const activeTasks = members.reduce((s, m) => s + m.metrics.activeTasks, 0);
      const overloadedCount = members.filter((m) => m.metrics.workloadStatus === 'overloaded').length;
      return {
        departmentId: dept.id,
        name: dept.name,
        code: dept.code,
        employeeCount: members.length,
        activeTasks,
        overloadedCount,
        averageTasksPerEmployee: members.length > 0 ? Number((activeTasks / members.length).toFixed(1)) : 0,
      };
    });
  }

  async previewReassignment(
    actor: AuthenticatedUser,
    dto: { taskId: string; fromEmployeeId: string; toEmployeeId: string },
  ) {
    const [task, workloadData] = await Promise.all([
      this.taskModel.findOne({ where: { id: dto.taskId, organizationId: actor.organizationId } }),
      this.getEmployeeWorkloads(actor),
    ]);
    if (!task) throw new NotFoundException('Task not found');

    const from = workloadData.employees.find((e) => e.employee.id === dto.fromEmployeeId);
    const to = workloadData.employees.find((e) => e.employee.id === dto.toEmployeeId);
    if (!from || !to) throw new NotFoundException('Employee not found');

    const hrs = task.estimatedHours ?? 0;
    const fromAfterTasks = Math.max(0, from.metrics.activeTasks - 1);
    const fromAfterHrs = Math.max(0, Number((from.metrics.estimatedRemainingHours - hrs).toFixed(1)));
    const toAfterTasks = to.metrics.activeTasks + 1;
    const toAfterHrs = Number((to.metrics.estimatedRemainingHours + hrs).toFixed(1));

    return {
      task: { id: task.id, taskKey: task.taskKey, title: task.title, estimatedHours: hrs },
      from: {
        employee: from.employee,
        before: from.metrics,
        after: {
          activeTasks: fromAfterTasks,
          estimatedRemainingHours: fromAfterHrs,
          workloadStatus: this.classifyWorkload(fromAfterTasks, fromAfterHrs, workloadData.thresholds),
        },
      },
      to: {
        employee: to.employee,
        before: to.metrics,
        after: {
          activeTasks: toAfterTasks,
          estimatedRemainingHours: toAfterHrs,
          workloadStatus: this.classifyWorkload(toAfterTasks, toAfterHrs, workloadData.thresholds),
        },
      },
      requiresManagerConfirmation: true,
    };
  }
}
