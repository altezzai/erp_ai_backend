import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Task } from '../tasks/models/task.model';
import { TaskType } from '../task-types/models/task-type.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Employee } from '../employees/models/employee.model';
import { TasksService } from '../tasks/tasks.service';
import { ProjectsService } from '../projects/projects.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { PriorityLevel } from '../projects/models/project.model';

@Injectable()
export class AgileService {
  constructor(
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskType) private readonly taskTypeModel: typeof TaskType,
    private readonly tasksService: TasksService,
    private readonly projectsService: ProjectsService,
  ) {}

  private async getEpicType(organizationId: string) {
    const epicType = await this.taskTypeModel.findOne({
      where: { organizationId, slug: 'epic' },
    });
    if (!epicType) {
      throw new BadRequestException('Epic task type is not configured in this organization');
    }
    return epicType;
  }

  async findProjectEpics(actor: AuthenticatedUser, projectId: string) {
    await this.projectsService.verifyProjectAccess(actor, projectId);
    const epicType = await this.getEpicType(actor.organizationId);

    const epics = await this.taskModel.findAll({
      where: { organizationId: actor.organizationId, projectId, taskTypeId: epicType.id },
      include: [
        { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
        {
          model: Employee,
          as: 'primaryAssignee',
          attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    const childTasks = await this.taskModel.findAll({
      where: { organizationId: actor.organizationId, projectId },
      attributes: ['id', 'epicId', 'storyPoints'],
      include: [{ model: TaskStatus, attributes: ['isClosed', 'category'] }],
    });

    const statsMap = new Map<string, { total: number; completed: number; totalPoints: number; completedPoints: number }>();
    for (const t of childTasks) {
      if (!t.epicId || t.status?.category === 'cancelled') continue;
      const e = statsMap.get(t.epicId) ?? { total: 0, completed: 0, totalPoints: 0, completedPoints: 0 };
      e.total += 1;
      e.totalPoints += t.storyPoints ?? 0;
      if (t.status?.isClosed) {
        e.completed += 1;
        e.completedPoints += t.storyPoints ?? 0;
      }
      statsMap.set(t.epicId, e);
    }

    return epics.map((ep) => {
      const s = statsMap.get(ep.id) ?? { total: 0, completed: 0, totalPoints: 0, completedPoints: 0 };
      return {
        ...(ep.toJSON() as unknown as Record<string, unknown>),
        childTaskCount: s.total,
        completedTaskCount: s.completed,
        totalPoints: s.totalPoints,
        completedPoints: s.completedPoints,
        progress: s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0,
      };
    });
  }

  async createEpic(
    actor: AuthenticatedUser,
    projectId: string,
    dto: {
      title: string;
      description?: string;
      priority?: PriorityLevel;
      primaryAssigneeId?: string | null;
      startDate?: string | null;
      dueDate?: string | null;
    },
  ) {
    const epicType = await this.getEpicType(actor.organizationId);
    return this.tasksService.create(actor, {
      projectId,
      taskTypeId: epicType.id,
      title: dto.title,
      description: dto.description,
      priority: dto.priority ?? 'high',
      primaryAssigneeId: dto.primaryAssigneeId ?? null,
      assigneeIds: dto.primaryAssigneeId ? [dto.primaryAssigneeId] : [],
      startDate: dto.startDate ?? null,
      dueDate: dto.dueDate ?? null,
    });
  }

  async getEpicDetail(actor: AuthenticatedUser, epicId: string) {
    const epic = await this.tasksService.findOne(actor, epicId);
    const childTasks = await this.taskModel.findAll({
      where: { organizationId: actor.organizationId, epicId },
      include: [
        { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
        { model: TaskType, attributes: ['id', 'name', 'icon', 'color'] },
        {
          model: Employee,
          as: 'primaryAssignee',
          attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
        },
      ],
      order: [['createdAt', 'ASC']],
    });
    return { ...epic, childTasks };
  }

  async deleteEpic(actor: AuthenticatedUser, epicId: string) {
    const linked = await this.taskModel.count({
      where: { organizationId: actor.organizationId, epicId },
    });
    if (linked > 0) {
      throw new BadRequestException(
        `Cannot delete epic while ${linked} story/task(s) are linked to it. Unlink them first.`,
      );
    }
    return this.tasksService.remove(actor, epicId);
  }
}
