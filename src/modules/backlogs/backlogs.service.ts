import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { BacklogItem } from './models/backlog-item.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskType } from '../task-types/models/task-type.model';
import { Employee } from '../employees/models/employee.model';
import { Sprint } from '../sprints/models/sprint.model';
import { SprintTask } from '../sprints/models/sprint-task.model';
import { BoardsService } from '../boards/boards.service';
import { RealtimeGateway } from '../../common/realtime/realtime.gateway';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class BacklogsService {
  constructor(
    @InjectModel(BacklogItem) private readonly backlogModel: typeof BacklogItem,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(Sprint) private readonly sprintModel: typeof Sprint,
    @InjectModel(SprintTask) private readonly sprintTaskModel: typeof SprintTask,
    private readonly sequelize: Sequelize,
    private readonly boardsService: BoardsService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async getBoardBacklog(actor: AuthenticatedUser, boardId: string, search?: string) {
    const board = await this.boardsService.verifyBoardAccess(actor, boardId);

    // Find tasks already allocated to an active or future sprint on this board
    const openSprints = await this.sprintModel.findAll({
      where: { boardId: board.id, status: { [Op.in]: ['future', 'active'] } },
      attributes: ['id'],
    });
    const openSprintIds = openSprints.map((s) => s.id);
    const allocatedRows =
      openSprintIds.length > 0
        ? await this.sprintTaskModel.findAll({
            where: { sprintId: { [Op.in]: openSprintIds } },
            attributes: ['taskId'],
          })
        : [];
    const allocatedTaskIds = new Set(allocatedRows.map((r) => r.taskId));

    const where: Record<string, unknown> = {
      organizationId: actor.organizationId,
      projectId: board.projectId,
      parentTaskId: null,
    };
    if (search) {
      where[Op.or as unknown as string] = [
        { taskKey: { [Op.like]: `%${search}%` } },
        { title: { [Op.like]: `%${search}%` } },
      ];
    }

    const [tasks, rankings] = await Promise.all([
      this.taskModel.findAll({
        where,
        include: [
          { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
          { model: TaskType, attributes: ['id', 'name', 'slug', 'icon', 'color'] },
          {
            model: Employee,
            as: 'primaryAssignee',
            attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
          },
          { model: Task, as: 'epic', attributes: ['id', 'taskKey', 'title'] },
        ],
      }),
      this.backlogModel.findAll({ where: { boardId: board.id } }),
    ]);

    const rankMap = new Map(rankings.map((r) => [r.taskId, r.rankOrder]));

    // Exclude tasks in open sprints and exclude epic-type containers themselves
    const backlogTasks = tasks
      .filter((t) => !allocatedTaskIds.has(t.id) && t.taskType?.slug !== 'epic' && !t.status?.isClosed)
      .map((t, idx) => ({
        ...(t.toJSON() as unknown as Record<string, unknown>),
        rankOrder: rankMap.get(t.id) ?? (idx + 1) * 1000,
      }))
      .sort((a, b) => Number(a.rankOrder) - Number(b.rankOrder));

    return { board, items: backlogTasks };
  }

  async addTaskToBacklog(actor: AuthenticatedUser, boardId: string, taskId: string) {
    const board = await this.boardsService.verifyBoardAccess(actor, boardId);
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId, projectId: board.projectId },
    });
    if (!task) throw new NotFoundException('Task not found in board project');

    const maxRank =
      ((await this.backlogModel.max('rankOrder', { where: { boardId: board.id } })) as number | null) ?? 0;

    const [item] = await this.backlogModel.findOrCreate({
      where: { boardId: board.id, taskId: task.id },
      defaults: {
        organizationId: actor.organizationId,
        boardId: board.id,
        taskId: task.id,
        rankOrder: maxRank + 1000,
        createdBy: actor.userId,
      } as BacklogItem,
    });
    return item;
  }

  async reorder(actor: AuthenticatedUser, boardId: string, orderedTaskIds: string[]) {
    const board = await this.boardsService.verifyBoardAccess(actor, boardId);

    await this.sequelize.transaction(async (transaction) => {
      for (let i = 0; i < orderedTaskIds.length; i++) {
        const taskId = orderedTaskIds[i];
        const rankOrder = (i + 1) * 1000;
        const [item, created] = await this.backlogModel.findOrCreate({
          where: { boardId: board.id, taskId },
          defaults: {
            organizationId: actor.organizationId,
            boardId: board.id,
            taskId,
            rankOrder,
            createdBy: actor.userId,
          } as BacklogItem,
          transaction,
        });
        if (!created) {
          await item.update({ rankOrder }, { transaction });
        }
      }
    });

    this.realtimeGateway.emitToBoard(actor.organizationId, board.id, 'backlog:reordered', {
      boardId: board.id,
      orderedTaskIds,
    });

    return { reordered: true, count: orderedTaskIds.length };
  }

  async removeFromBacklog(actor: AuthenticatedUser, boardId: string, taskId: string) {
    await this.boardsService.verifyBoardAccess(actor, boardId);
    await this.backlogModel.destroy({
      where: { organizationId: actor.organizationId, boardId, taskId },
    });
    return { removed: true };
  }
}
