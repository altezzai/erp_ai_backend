import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { Sprint } from './models/sprint.model';
import { SprintTask } from './models/sprint-task.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskType } from '../task-types/models/task-type.model';
import { Employee } from '../employees/models/employee.model';
import { BoardsService } from '../boards/boards.service';
import { ProjectActivityService } from '../project-activity/project-activity.service';
import { RealtimeGateway } from '../../common/realtime/realtime.gateway';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CompleteSprintDto, CreateSprintDto, UpdateSprintDto } from './dto/sprint.dto';

@Injectable()
export class SprintsService {
  constructor(
    @InjectModel(Sprint) private readonly sprintModel: typeof Sprint,
    @InjectModel(SprintTask) private readonly sprintTaskModel: typeof SprintTask,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    private readonly sequelize: Sequelize,
    private readonly boardsService: BoardsService,
    private readonly projectActivityService: ProjectActivityService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  private validateDateOrder(startDate?: string | null, endDate?: string | null) {
    if (startDate && endDate && startDate >= endDate) {
      throw new BadRequestException('Sprint start date must be strictly before end date');
    }
  }

  async findAll(actor: AuthenticatedUser, query: { boardId?: string; projectId?: string; status?: string }) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    if (query.boardId) {
      await this.boardsService.verifyBoardAccess(actor, query.boardId);
      where.boardId = query.boardId;
    }
    if (query.projectId) where.projectId = query.projectId;
    if (query.status) where.status = query.status;

    const sprints = await this.sprintModel.findAll({
      where,
      include: [
        {
          model: SprintTask,
          include: [
            {
              model: Task,
              include: [
                { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
                { model: TaskType, attributes: ['id', 'name', 'icon', 'color'] },
                {
                  model: Employee,
                  as: 'primaryAssignee',
                  attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
                },
              ],
            },
          ],
        },
      ],
      order: [['createdAt', 'DESC']],
    });

    return sprints.map((s) => {
      const tasks = (s.sprintTasks ?? []).map((st) => st.task).filter(Boolean);
      const totalTasks = tasks.length;
      const completedTasks = tasks.filter((t) => t.status?.isClosed).length;
      const totalPoints = tasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);
      const donePoints = tasks
        .filter((t) => t.status?.isClosed)
        .reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);

      return {
        ...(s.toJSON() as unknown as Record<string, unknown>),
        tasks,
        totalTasks,
        completedTasks,
        totalPoints,
        donePoints,
        progress: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      };
    });
  }

  async findOne(actor: AuthenticatedUser, id: string) {
    const sprint = await this.sprintModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [
        {
          model: SprintTask,
          include: [
            {
              model: Task,
              include: [
                { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
                { model: TaskType, attributes: ['id', 'name', 'icon', 'color'] },
                {
                  model: Employee,
                  as: 'primaryAssignee',
                  attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
                },
              ],
            },
          ],
        },
      ],
    });
    if (!sprint) throw new NotFoundException('Sprint not found');
    await this.boardsService.verifyBoardAccess(actor, sprint.boardId);
    return sprint;
  }

  async create(actor: AuthenticatedUser, dto: CreateSprintDto) {
    const board = await this.boardsService.verifyBoardAccess(actor, dto.boardId);
    this.validateDateOrder(dto.startDate, dto.endDate);

    const sprint = await this.sprintModel.create({
      organizationId: actor.organizationId,
      projectId: board.projectId,
      boardId: board.id,
      name: dto.name.trim(),
      goal: dto.goal ?? null,
      startDate: dto.startDate ?? null,
      endDate: dto.endDate ?? null,
      status: 'future',
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as Sprint);

    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: board.projectId,
      userId: actor.userId,
      activityType: 'sprint_created',
      summary: `Created sprint "${sprint.name}"`,
    });

    return sprint;
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateSprintDto) {
    const sprint = await this.findOne(actor, id);
    if (sprint.status === 'completed') {
      throw new BadRequestException('Completed sprint history cannot be modified');
    }
    this.validateDateOrder(dto.startDate ?? sprint.startDate, dto.endDate ?? sprint.endDate);

    await sprint.update({
      name: dto.name ? dto.name.trim() : sprint.name,
      goal: dto.goal !== undefined ? dto.goal : sprint.goal,
      startDate: dto.startDate !== undefined ? dto.startDate : sprint.startDate,
      endDate: dto.endDate !== undefined ? dto.endDate : sprint.endDate,
      updatedBy: actor.userId,
    });
    return sprint;
  }

  async addTask(actor: AuthenticatedUser, sprintId: string, taskId: string) {
    const sprint = await this.findOne(actor, sprintId);
    if (sprint.status === 'completed' || sprint.status === 'cancelled') {
      throw new BadRequestException('Cannot add tasks to a completed or cancelled sprint');
    }

    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId, projectId: sprint.projectId },
    });
    if (!task) throw new NotFoundException('Task not found in this project');

    // Prevent accidental duplication across open sprints on the same board
    const openSprints = await this.sprintModel.findAll({
      where: { boardId: sprint.boardId, status: { [Op.in]: ['future', 'active'] }, id: { [Op.ne]: sprint.id } },
      attributes: ['id'],
    });
    if (openSprints.length > 0) {
      await this.sprintTaskModel.destroy({
        where: { sprintId: { [Op.in]: openSprints.map((s) => s.id) }, taskId: task.id },
      });
    }

    await this.sprintTaskModel.findOrCreate({
      where: { sprintId: sprint.id, taskId: task.id },
      defaults: {
        organizationId: actor.organizationId,
        sprintId: sprint.id,
        taskId: task.id,
        rankOrder: 1000,
        addedAt: new Date(),
        storyPointsSnapshot: task.storyPoints,
      } as SprintTask,
    });

    this.realtimeGateway.emitToBoard(actor.organizationId, sprint.boardId, 'sprint:updated', {
      sprintId: sprint.id,
    });

    return this.findOne(actor, sprint.id);
  }

  async removeTask(actor: AuthenticatedUser, sprintId: string, taskId: string) {
    const sprint = await this.findOne(actor, sprintId);
    if (sprint.status === 'completed') {
      throw new BadRequestException('Cannot alter tasks in a completed sprint');
    }
    await this.sprintTaskModel.destroy({
      where: { organizationId: actor.organizationId, sprintId: sprint.id, taskId },
    });
    return { removed: true };
  }

  async start(actor: AuthenticatedUser, id: string, dto?: { startDate?: string; endDate?: string; goal?: string }) {
    const sprint = await this.findOne(actor, id);
    if (sprint.status !== 'future') {
      throw new BadRequestException('Only a future sprint can be started');
    }

    const board = await this.boardsService.verifyBoardAccess(actor, sprint.boardId);
    if (!board.allowMultipleActiveSprints) {
      const existingActive = await this.sprintModel.findOne({
        where: { boardId: sprint.boardId, status: 'active' },
      });
      if (existingActive) {
        throw new ConflictException(
          `Board already has an active sprint ("${existingActive.name}"). Complete it before starting a new sprint.`,
        );
      }
    }

    const startDate = dto?.startDate ?? sprint.startDate ?? new Date().toISOString().slice(0, 10);
    const endDate =
      dto?.endDate ??
      sprint.endDate ??
      new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    this.validateDateOrder(startDate, endDate);

    const tasks = (sprint.sprintTasks ?? []).map((st) => st.task).filter(Boolean);
    const committedPoints = tasks.reduce((sum, t) => sum + (t.storyPoints ?? 0), 0);

    await sprint.update({
      status: 'active',
      startDate,
      endDate,
      goal: dto?.goal !== undefined ? dto.goal : sprint.goal,
      committedPoints,
      startedAt: new Date(),
      startedBy: actor.userId,
      updatedBy: actor.userId,
    });

    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: sprint.projectId,
      userId: actor.userId,
      activityType: 'sprint_started',
      summary: `Started sprint "${sprint.name}" (${tasks.length} tasks, ${committedPoints} pts)`,
    });

    this.realtimeGateway.emitToBoard(actor.organizationId, sprint.boardId, 'sprint:updated', {
      sprintId: sprint.id,
      status: 'active',
    });

    return sprint;
  }

  async complete(actor: AuthenticatedUser, id: string, dto: CompleteSprintDto) {
    const sprint = await this.findOne(actor, id);
    if (sprint.status !== 'active') {
      throw new BadRequestException('Only an active sprint can be completed');
    }

    if (dto.incompleteAction === 'next_sprint' && !dto.targetSprintId) {
      throw new BadRequestException('targetSprintId is required when moving incomplete tasks to next sprint');
    }

    const sprintTasks = sprint.sprintTasks ?? [];
    const completed = sprintTasks.filter((st) => st.task?.status?.isClosed);
    const incomplete = sprintTasks.filter((st) => !st.task?.status?.isClosed);
    const completedPoints = completed.reduce((sum, st) => sum + (st.task?.storyPoints ?? 0), 0);

    await this.sequelize.transaction(async (transaction) => {
      for (const st of completed) {
        await st.update(
          { completedInSprint: true, storyPointsSnapshot: st.task?.storyPoints ?? 0 },
          { transaction },
        );
      }

      if (incomplete.length > 0 && dto.incompleteAction === 'next_sprint' && dto.targetSprintId) {
        const target = await this.sprintModel.findOne({
          where: { id: dto.targetSprintId, boardId: sprint.boardId, status: 'future' },
          transaction,
        });
        if (!target) throw new NotFoundException('Target future sprint not found on this board');

        for (const st of incomplete) {
          await this.sprintTaskModel.findOrCreate({
            where: { sprintId: target.id, taskId: st.taskId },
            defaults: {
              organizationId: actor.organizationId,
              sprintId: target.id,
              taskId: st.taskId,
              rankOrder: st.rankOrder,
              addedAt: new Date(),
              storyPointsSnapshot: st.task?.storyPoints ?? 0,
            } as SprintTask,
            transaction,
          });
        }
      }

      await sprint.update(
        {
          status: 'completed',
          completedPoints,
          completedAt: new Date(),
          completedBy: actor.userId,
          updatedBy: actor.userId,
        },
        { transaction },
      );
    });

    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: sprint.projectId,
      userId: actor.userId,
      activityType: 'sprint_completed',
      summary: `Completed sprint "${sprint.name}" (${completed.length} completed, ${incomplete.length} moved to ${dto.incompleteAction})`,
    });

    this.realtimeGateway.emitToBoard(actor.organizationId, sprint.boardId, 'sprint:updated', {
      sprintId: sprint.id,
      status: 'completed',
    });

    return {
      sprintId: sprint.id,
      completedCount: completed.length,
      incompleteCount: incomplete.length,
      completedPoints,
      incompleteAction: dto.incompleteAction,
    };
  }

  async cancel(actor: AuthenticatedUser, id: string) {
    const sprint = await this.findOne(actor, id);
    if (sprint.status === 'completed') {
      throw new BadRequestException('Completed sprints cannot be cancelled');
    }
    await sprint.update({ status: 'cancelled', updatedBy: actor.userId });
    return sprint;
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const sprint = await this.findOne(actor, id);
    if (sprint.status !== 'future') {
      throw new BadRequestException('Only empty future sprints can be deleted');
    }
    if ((sprint.sprintTasks?.length ?? 0) > 0) {
      throw new BadRequestException('Remove all tasks from the sprint before deleting it');
    }
    await sprint.destroy();
    return { deleted: true };
  }

  async getReport(actor: AuthenticatedUser, id: string) {
    const sprint = await this.findOne(actor, id);
    const items = sprint.sprintTasks ?? [];
    const completed = items.filter((st) => st.completedInSprint || st.task?.status?.isClosed);
    const incomplete = items.filter((st) => !st.completedInSprint && !st.task?.status?.isClosed);

    return {
      sprint,
      committedPoints: sprint.committedPoints,
      completedPoints: completed.reduce((s, st) => s + (st.task?.storyPoints ?? st.storyPointsSnapshot ?? 0), 0),
      completedTasks: completed.map((st) => st.task),
      incompleteTasks: incomplete.map((st) => st.task),
      completionRate: items.length > 0 ? Math.round((completed.length / items.length) * 100) : 0,
    };
  }
}
