import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Worklog } from './models/worklog.model';
import { ActiveTimer } from './models/active-timer.model';
import { Task } from '../tasks/models/task.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { ProjectsService } from '../projects/projects.service';
import { TaskHistoryService } from '../task-history/task-history.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class WorklogsService {
  constructor(
    @InjectModel(Worklog) private readonly worklogModel: typeof Worklog,
    @InjectModel(ActiveTimer) private readonly timerModel: typeof ActiveTimer,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    private readonly projectsService: ProjectsService,
    private readonly taskHistoryService: TaskHistoryService,
  ) {}

  private async requireEmployee(actor: AuthenticatedUser) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!emp) {
      throw new BadRequestException('Your user account is not linked to an employee profile');
    }
    return emp;
  }

  async findForTask(actor: AuthenticatedUser, taskId: string) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    const logs = await this.worklogModel.findAll({
      where: { organizationId: actor.organizationId, taskId },
      include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'] }],
      order: [
        ['workDate', 'DESC'],
        ['createdAt', 'DESC'],
      ],
    });

    const totalMinutes = logs.reduce((sum, l) => sum + l.durationMinutes, 0);
    const billableMinutes = logs.filter((l) => l.isBillable).reduce((sum, l) => sum + l.durationMinutes, 0);
    const estimatedMinutes = Math.round((task.estimatedHours ?? 0) * 60);
    const remainingMinutes = Math.max(0, estimatedMinutes - totalMinutes);

    return {
      items: logs,
      summary: {
        estimatedMinutes,
        spentMinutes: totalMinutes,
        remainingMinutes,
        billableMinutes,
        nonBillableMinutes: totalMinutes - billableMinutes,
      },
    };
  }

  async findAll(
    actor: AuthenticatedUser,
    query: { employeeId?: string; projectId?: string; fromDate?: string; toDate?: string },
  ) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.projectId) where.projectId = query.projectId;
    if (query.fromDate || query.toDate) {
      where.workDate = {
        ...(query.fromDate ? { [Op.gte]: query.fromDate } : {}),
        ...(query.toDate ? { [Op.lte]: query.toDate } : {}),
      };
    }

    const items = await this.worklogModel.findAll({
      where,
      include: [
        { model: Task, attributes: ['id', 'taskKey', 'title'] },
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: Employee, attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'] },
      ],
      order: [
        ['workDate', 'DESC'],
        ['createdAt', 'DESC'],
      ],
      limit: 200,
    });

    const totalMinutes = items.reduce((s, l) => s + l.durationMinutes, 0);
    const billableMinutes = items.filter((l) => l.isBillable).reduce((s, l) => s + l.durationMinutes, 0);
    return { items, summary: { totalMinutes, billableMinutes, nonBillableMinutes: totalMinutes - billableMinutes } };
  }

  async create(
    actor: AuthenticatedUser,
    taskId: string,
    dto: { workDate?: string; durationMinutes: number; description?: string; isBillable?: boolean },
  ) {
    if (!dto.durationMinutes || dto.durationMinutes <= 0) {
      throw new BadRequestException('Duration must be greater than 0 minutes');
    }

    const emp = await this.requireEmployee(actor);
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    const log = await this.worklogModel.create({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      employeeId: emp.id,
      workDate: dto.workDate ?? new Date().toISOString().slice(0, 10),
      durationMinutes: Math.round(dto.durationMinutes),
      description: dto.description?.trim() ?? null,
      isBillable: dto.isBillable ?? true,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as Worklog);

    await this.taskHistoryService.record({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      userId: actor.userId,
      actionType: 'worklog_added',
      summary: `Logged ${Math.round(dto.durationMinutes)}m on ${task.taskKey}`,
    });

    return log;
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: { durationMinutes?: number; description?: string; workDate?: string; isBillable?: boolean },
  ) {
    const log = await this.worklogModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!log) throw new NotFoundException('Worklog not found');

    const emp = await this.requireEmployee(actor);
    if (log.employeeId !== emp.id && !actor.isSuperAdmin && !actor.roles.includes('org_admin')) {
      throw new ForbiddenException('You can only edit your own worklogs');
    }
    if (dto.durationMinutes !== undefined && dto.durationMinutes <= 0) {
      throw new BadRequestException('Duration must be positive');
    }

    await log.update({
      durationMinutes: dto.durationMinutes !== undefined ? Math.round(dto.durationMinutes) : log.durationMinutes,
      description: dto.description !== undefined ? dto.description : log.description,
      workDate: dto.workDate ?? log.workDate,
      isBillable: dto.isBillable !== undefined ? dto.isBillable : log.isBillable,
      updatedBy: actor.userId,
    });
    return log;
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const log = await this.worklogModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!log) throw new NotFoundException('Worklog not found');

    const emp = await this.requireEmployee(actor);
    if (log.employeeId !== emp.id && !actor.isSuperAdmin && !actor.roles.includes('org_admin')) {
      throw new ForbiddenException('You can only delete your own worklogs');
    }
    await log.destroy();
    return { deleted: true };
  }

  // --- Active Timers ---
  async getMyActiveTimer(actor: AuthenticatedUser) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!emp) return null;
    return this.timerModel.findOne({
      where: { organizationId: actor.organizationId, employeeId: emp.id },
      include: [{ model: Task, attributes: ['id', 'taskKey', 'title'] }],
    });
  }

  async startTimer(actor: AuthenticatedUser, taskId: string, description?: string) {
    const emp = await this.requireEmployee(actor);
    const existing = await this.timerModel.findOne({
      where: { organizationId: actor.organizationId, employeeId: emp.id },
    });
    if (existing) {
      throw new ConflictException('You already have a running timer. Stop it before starting a new timer.');
    }

    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    return this.timerModel.create({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      employeeId: emp.id,
      startedAt: new Date(),
      description: description ?? null,
      isBillable: true,
    } as ActiveTimer);
  }

  async stopTimer(actor: AuthenticatedUser, taskId: string, description?: string) {
    const emp = await this.requireEmployee(actor);
    const timer = await this.timerModel.findOne({
      where: { organizationId: actor.organizationId, employeeId: emp.id, taskId },
    });
    if (!timer) {
      throw new NotFoundException('No active timer found for this task');
    }

    const now = new Date();
    const durationMinutes = Math.max(1, Math.round((now.getTime() - timer.startedAt.getTime()) / 60000));

    const log = await this.worklogModel.create({
      organizationId: actor.organizationId,
      projectId: timer.projectId,
      taskId: timer.taskId,
      employeeId: emp.id,
      workDate: now.toISOString().slice(0, 10),
      startTime: timer.startedAt,
      endTime: now,
      durationMinutes,
      description: description ?? timer.description ?? 'Tracked via live timer',
      isBillable: timer.isBillable,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as Worklog);

    await timer.destroy();
    return log;
  }
}
