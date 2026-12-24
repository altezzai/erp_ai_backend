import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { Board } from './models/board.model';
import { BoardColumn } from './models/board-column.model';
import { BoardMember } from './models/board-member.model';
import { Project } from '../projects/models/project.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskType } from '../task-types/models/task-type.model';
import { TaskLabel } from '../task-labels/models/task-label.model';
import { Employee } from '../employees/models/employee.model';
import { User } from '../users/models/user.model';
import { Sprint } from '../sprints/models/sprint.model';
import { SprintTask } from '../sprints/models/sprint-task.model';
import { ProjectsService } from '../projects/projects.service';
import { WorkflowsService } from '../workflows/workflows.service';
import { TaskHistoryService } from '../task-history/task-history.service';
import { RealtimeGateway } from '../../common/realtime/realtime.gateway';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import {
  CreateBoardDto,
  MoveBoardTaskDto,
  UpdateBoardColumnsDto,
  UpdateBoardDto,
} from './dto/board.dto';

@Injectable()
export class BoardsService {
  constructor(
    @InjectModel(Board) private readonly boardModel: typeof Board,
    @InjectModel(BoardColumn) private readonly columnModel: typeof BoardColumn,
    @InjectModel(BoardMember) private readonly memberModel: typeof BoardMember,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskStatus) private readonly taskStatusModel: typeof TaskStatus,
    @InjectModel(Sprint) private readonly sprintModel: typeof Sprint,
    @InjectModel(SprintTask) private readonly sprintTaskModel: typeof SprintTask,
    private readonly sequelize: Sequelize,
    private readonly projectsService: ProjectsService,
    private readonly workflowsService: WorkflowsService,
    private readonly taskHistoryService: TaskHistoryService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async verifyBoardAccess(actor: AuthenticatedUser, boardId: string): Promise<Board> {
    const board = await this.boardModel.findOne({
      where: { id: boardId, organizationId: actor.organizationId },
      include: [
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: BoardColumn },
        {
          model: BoardMember,
          include: [{ model: User, attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] }],
        },
      ],
    });
    if (!board) throw new NotFoundException('Board not found');

    await this.projectsService.verifyProjectAccess(actor, board.projectId);

    if (
      board.visibility === 'private' &&
      !actor.isSuperAdmin &&
      board.ownerUserId !== actor.userId &&
      !board.members?.some((m) => m.userId === actor.userId)
    ) {
      throw new ForbiddenException('You do not have access to this private board');
    }

    board.columns = (board.columns ?? []).sort((a, b) => a.sortOrder - b.sortOrder);
    return board;
  }

  async findAll(
    actor: AuthenticatedUser,
    query: { projectId?: string; boardType?: string; includeArchived?: string },
  ) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    if (query.projectId) where.projectId = query.projectId;
    if (query.boardType) where.boardType = query.boardType;
    if (query.includeArchived !== 'true') where.status = 'active';

    const boards = await this.boardModel.findAll({
      where,
      include: [
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: BoardColumn },
      ],
      order: [['createdAt', 'DESC']],
    });

    return boards.map((b) => {
      b.columns = (b.columns ?? []).sort((x, y) => x.sortOrder - y.sortOrder);
      return b;
    });
  }

  async create(actor: AuthenticatedUser, dto: CreateBoardDto) {
    await this.projectsService.verifyProjectAccess(actor, dto.projectId);

    const statuses = await this.taskStatusModel.findAll({
      where: { organizationId: actor.organizationId },
      order: [['sortOrder', 'ASC']],
    });
    const bySlug = Object.fromEntries(statuses.map((s) => [s.slug, s.id]));

    const created = await this.sequelize.transaction(async (transaction) => {
      const board = await this.boardModel.create(
        {
          organizationId: actor.organizationId,
          projectId: dto.projectId,
          teamId: dto.teamId ?? null,
          name: dto.name.trim(),
          description: dto.description ?? null,
          boardType: dto.boardType,
          ownerUserId: actor.userId,
          visibility: dto.visibility ?? 'project',
          allowMultipleActiveSprints: dto.allowMultipleActiveSprints ?? false,
          filterConfig: {},
          cardConfig: { showStoryPoints: true, showDueDate: true, showLabels: true, showEpic: true },
          status: 'active',
          createdBy: actor.userId,
          updatedBy: actor.userId,
        } as unknown as Board,
        { transaction },
      );

      const defaultColumns = [
        { name: 'To Do', color: '#64748B', ids: [bySlug.todo, bySlug.reopened].filter(Boolean), wip: null },
        { name: 'In Progress', color: '#3985E8', ids: [bySlug.in_progress, bySlug.blocked].filter(Boolean), wip: 5 },
        { name: 'In Review', color: '#635BDB', ids: [bySlug.in_review].filter(Boolean), wip: 4 },
        { name: 'Completed', color: '#16A34A', ids: [bySlug.completed].filter(Boolean), wip: null },
      ];

      await this.columnModel.bulkCreate(
        defaultColumns.map(
          (col, idx) =>
            ({
              organizationId: actor.organizationId,
              boardId: board.id,
              name: col.name,
              color: col.color,
              sortOrder: idx,
              mappedStatusIds: col.ids,
              wipLimit: col.wip,
            }) as BoardColumn,
        ),
        { transaction },
      );

      await this.memberModel.create(
        {
          organizationId: actor.organizationId,
          boardId: board.id,
          userId: actor.userId,
          role: 'admin',
        } as BoardMember,
        { transaction },
      );

      return board;
    });

    return this.verifyBoardAccess(actor, created.id);
  }

  async update(actor: AuthenticatedUser, boardId: string, dto: UpdateBoardDto) {
    const board = await this.verifyBoardAccess(actor, boardId);
    await board.update({ ...dto, updatedBy: actor.userId });
    return this.verifyBoardAccess(actor, board.id);
  }

  async archive(actor: AuthenticatedUser, boardId: string) {
    const board = await this.verifyBoardAccess(actor, boardId);
    await board.update({ status: 'archived', archivedAt: new Date(), updatedBy: actor.userId });
    return board;
  }

  async restore(actor: AuthenticatedUser, boardId: string) {
    const board = await this.verifyBoardAccess(actor, boardId);
    await board.update({ status: 'active', archivedAt: null, updatedBy: actor.userId });
    return board;
  }

  async remove(actor: AuthenticatedUser, boardId: string) {
    const board = await this.verifyBoardAccess(actor, boardId);
    await board.destroy();
    return { deleted: true };
  }

  async updateColumns(actor: AuthenticatedUser, boardId: string, dto: UpdateBoardColumnsDto) {
    const board = await this.verifyBoardAccess(actor, boardId);
    await this.sequelize.transaction(async (transaction) => {
      await this.columnModel.destroy({ where: { boardId: board.id }, transaction });
      await this.columnModel.bulkCreate(
        dto.columns.map(
          (c, idx) =>
            ({
              organizationId: actor.organizationId,
              boardId: board.id,
              name: c.name.trim(),
              color: c.color ?? '#635BDB',
              sortOrder: idx,
              mappedStatusIds: c.mappedStatusIds,
              wipLimit: c.wipLimit ?? null,
            }) as BoardColumn,
        ),
        { transaction },
      );
    });

    return this.verifyBoardAccess(actor, board.id);
  }

  async addMember(
    actor: AuthenticatedUser,
    boardId: string,
    userId: string,
    role: 'admin' | 'editor' | 'viewer' = 'editor',
  ) {
    const board = await this.verifyBoardAccess(actor, boardId);
    await this.memberModel.findOrCreate({
      where: { boardId: board.id, userId },
      defaults: {
        organizationId: actor.organizationId,
        boardId: board.id,
        userId,
        role,
      } as BoardMember,
    });
    return this.verifyBoardAccess(actor, board.id);
  }

  async getBoardTasks(
    actor: AuthenticatedUser,
    boardId: string,
    query: {
      sprintId?: string;
      assigneeId?: string;
      priority?: string;
      taskTypeId?: string;
      epicId?: string;
      search?: string;
    },
  ) {
    const board = await this.verifyBoardAccess(actor, boardId);
    const where: Record<string, unknown> = {
      organizationId: actor.organizationId,
      projectId: board.projectId,
      parentTaskId: null,
    };

    // For Scrum boards, scope to requested or active sprint
    let activeSprint: Sprint | null = null;
    if (board.boardType === 'scrum') {
      activeSprint = query.sprintId
        ? await this.sprintModel.findOne({ where: { id: query.sprintId, boardId: board.id } })
        : await this.sprintModel.findOne({ where: { boardId: board.id, status: 'active' } });

      if (activeSprint) {
        const sprintTaskRows = await this.sprintTaskModel.findAll({
          where: { sprintId: activeSprint.id },
          attributes: ['taskId'],
        });
        const ids = sprintTaskRows.map((st) => st.taskId);
        if (ids.length === 0) {
          return { board, activeSprint, columns: board.columns.map((c) => ({ ...c.toJSON(), tasks: [] })) };
        }
        where.id = { [Op.in]: ids };
      } else {
        return { board, activeSprint: null, columns: board.columns.map((c) => ({ ...c.toJSON(), tasks: [] })) };
      }
    }

    if (query.assigneeId) where.primaryAssigneeId = query.assigneeId;
    if (query.priority) where.priority = query.priority;
    if (query.taskTypeId) where.taskTypeId = query.taskTypeId;
    if (query.epicId) where.epicId = query.epicId;
    if (query.search) {
      where[Op.or as unknown as string] = [
        { taskKey: { [Op.like]: `%${query.search}%` } },
        { title: { [Op.like]: `%${query.search}%` } },
      ];
    }

    const tasks = await this.taskModel.findAll({
      where,
      include: [
        { model: TaskStatus, attributes: ['id', 'name', 'slug', 'category', 'color', 'isClosed'] },
        { model: TaskType, attributes: ['id', 'name', 'slug', 'icon', 'color'] },
        {
          model: Employee,
          as: 'primaryAssignee',
          attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
        },
        {
          model: Employee,
          as: 'assignees',
          attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
        },
        { model: TaskLabel, attributes: ['id', 'name', 'color'] },
        { model: Task, as: 'epic', attributes: ['id', 'taskKey', 'title'] },
        { model: Task, as: 'subtasks', attributes: ['id', 'completedAt'] },
      ],
      order: [
        ['boardRank', 'ASC'],
        ['createdAt', 'ASC'],
      ],
    });

    const columnsWithTasks = board.columns.map((col) => {
      const mapped = new Set(col.mappedStatusIds ?? []);
      const colTasks = tasks
        .filter((t) => mapped.has(t.statusId))
        .map((t) => {
          const subCount = t.subtasks?.length ?? 0;
          const subDone = (t.subtasks ?? []).filter((s) => Boolean(s.completedAt)).length;
          return {
            ...(t.toJSON() as unknown as Record<string, unknown>),
            subtaskCount: subCount,
            completedSubtaskCount: subDone,
          };
        });
      return {
        ...(col.toJSON() as unknown as Record<string, unknown>),
        tasks: colTasks,
        wipExceeded: col.wipLimit ? colTasks.length > col.wipLimit : false,
      };
    });

    return { board, activeSprint, columns: columnsWithTasks };
  }

  async moveTask(actor: AuthenticatedUser, boardId: string, dto: MoveBoardTaskDto) {
    const board = await this.verifyBoardAccess(actor, boardId);
    const column = board.columns.find((c) => c.id === dto.targetColumnId);
    if (!column) throw new NotFoundException('Target board column not found');

    const targetStatusId = dto.targetStatusId || column.mappedStatusIds?.[0];
    if (!targetStatusId) {
      throw new BadRequestException('Target column has no mapped task status');
    }

    const task = await this.taskModel.findOne({
      where: { id: dto.taskId, organizationId: actor.organizationId, projectId: board.projectId },
      include: [{ model: TaskStatus }],
    });
    if (!task) throw new NotFoundException('Task not found on this board');

    // Enforce workflow transitions if a workflow is assigned to this project/taskType
    if (task.statusId !== targetStatusId) {
      await this.workflowsService.validateTransition(actor, task, targetStatusId, dto.comment);
    }

    const nextStatus = await this.taskStatusModel.findOne({
      where: { id: targetStatusId, organizationId: actor.organizationId },
    });
    if (!nextStatus) throw new NotFoundException('Target task status not found');

    const now = new Date();
    const prevStatusName = task.status?.name ?? 'Unknown';

    await task.update({
      statusId: nextStatus.id,
      boardRank: dto.newRank ?? task.boardRank,
      startedAt: !task.startedAt && nextStatus.category === 'in_progress' ? now : task.startedAt,
      completedAt: nextStatus.isClosed ? now : null,
      updatedBy: actor.userId,
    });

    if (prevStatusName !== nextStatus.name) {
      await this.taskHistoryService.record({
        organizationId: actor.organizationId,
        projectId: task.projectId,
        taskId: task.id,
        userId: actor.userId,
        actionType: 'status_changed',
        fieldChanged: 'status',
        previousValue: prevStatusName,
        newValue: nextStatus.name,
        summary: `Moved ${task.taskKey} from "${prevStatusName}" to "${nextStatus.name}"`,
      });
    }

    this.realtimeGateway.emitToBoard(actor.organizationId, board.id, 'board:task_moved', {
      boardId: board.id,
      taskId: task.id,
      targetColumnId: column.id,
      statusId: nextStatus.id,
      boardRank: task.boardRank,
      movedBy: actor.userId,
    });

    return {
      taskId: task.id,
      statusId: nextStatus.id,
      boardRank: task.boardRank,
      columnId: column.id,
    };
  }
}
