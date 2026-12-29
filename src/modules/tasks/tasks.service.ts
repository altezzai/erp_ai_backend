import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op, Transaction } from 'sequelize';
import { Task } from './models/task.model';
import { TaskChecklist } from './models/task-checklist.model';
import { TaskChecklistItem } from './models/task-checklist-item.model';
import { Project } from '../projects/models/project.model';
import { TaskType } from '../task-types/models/task-type.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { TaskLabel } from '../task-labels/models/task-label.model';
import { TaskLabelAssignment } from '../task-labels/models/task-label-assignment.model';
import { TaskDependency } from '../task-dependencies/models/task-dependency.model';
import { TaskWatcher } from '../task-watchers/models/task-watcher.model';
import { Employee } from '../employees/models/employee.model';
import { User } from '../users/models/user.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { ProjectsService } from '../projects/projects.service';
import { TaskHistoryService } from '../task-history/task-history.service';
import { NotificationsService } from '../notifications/notifications.service';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import {
  BulkTaskActionDto,
  CreateChecklistItemDto,
  CreateTaskDependencyDto,
  CreateTaskDto,
  UpdateChecklistItemDto,
  UpdateTaskAssigneesDto,
  UpdateTaskDto,
} from './dto/task.dto';

@Injectable()
export class TasksService {
  constructor(
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(TaskType) private readonly taskTypeModel: typeof TaskType,
    @InjectModel(TaskStatus) private readonly taskStatusModel: typeof TaskStatus,
    @InjectModel(TaskAssignee) private readonly taskAssigneeModel: typeof TaskAssignee,
    @InjectModel(TaskLabel) private readonly taskLabelModel: typeof TaskLabel,
    @InjectModel(TaskLabelAssignment) private readonly taskLabelAssignmentModel: typeof TaskLabelAssignment,
    @InjectModel(TaskChecklist) private readonly checklistModel: typeof TaskChecklist,
    @InjectModel(TaskChecklistItem) private readonly checklistItemModel: typeof TaskChecklistItem,
    @InjectModel(TaskDependency) private readonly dependencyModel: typeof TaskDependency,
    @InjectModel(TaskWatcher) private readonly watcherModel: typeof TaskWatcher,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    private readonly sequelize: Sequelize,
    private readonly projectsService: ProjectsService,
    private readonly taskHistoryService: TaskHistoryService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Concurrency-safe transactional task number generator.
   * Locks the project row FOR UPDATE on MySQL so simultaneous task creations
   * never receive duplicate numbers.
   */
  private async allocateTaskKey(
    organizationId: string,
    projectId: string,
    transaction: Transaction,
  ): Promise<{ taskNumber: number; taskKey: string; project: Project }> {
    const isSqlite = this.sequelize.getDialect() === 'sqlite';
    const project = await this.projectModel.findOne({
      where: { id: projectId, organizationId },
      transaction,
      ...(isSqlite ? {} : { lock: transaction.LOCK.UPDATE }),
    });
    if (!project) {
      throw new NotFoundException('Project not found');
    }

    const nextNumber = (project.nextTaskSequence ?? 100) + 1;
    await project.update({ nextTaskSequence: nextNumber }, { transaction });
    return {
      taskNumber: nextNumber,
      taskKey: `${project.projectKey}-${nextNumber}`,
      project,
    };
  }

  /**
   * Prevent circular parent-child relationships and cross-org/cross-project links.
   */
  async validateParentTask(
    organizationId: string,
    projectId: string,
    parentTaskId: string,
    selfTaskId?: string,
  ) {
    if (selfTaskId && parentTaskId === selfTaskId) {
      throw new BadRequestException('A task cannot be its own parent');
    }

    let currentId: string | null = parentTaskId;
    const visited = new Set<string>(selfTaskId ? [selfTaskId] : []);

    while (currentId) {
      if (visited.has(currentId)) {
        throw new BadRequestException('Circular parent-subtask relationship detected');
      }
      visited.add(currentId);
      const node: Task | null = await this.taskModel.findOne({
        where: { id: currentId, organizationId },
        attributes: ['id', 'projectId', 'parentTaskId'],
      });
      if (!node) {
        throw new NotFoundException('Parent task not found in this organization');
      }
      if (node.projectId !== projectId) {
        throw new BadRequestException('Subtasks must belong to the same project as their parent task');
      }
      currentId = node.parentTaskId;
    }
  }

  private async resolveDefaultStatus(organizationId: string, requestedStatusId?: string) {
    if (requestedStatusId) {
      const s = await this.taskStatusModel.findOne({
        where: { id: requestedStatusId, organizationId },
      });
      if (!s) throw new NotFoundException('Task status not found');
      return s;
    }
    const def =
      (await this.taskStatusModel.findOne({ where: { organizationId, isDefault: true } })) ??
      (await this.taskStatusModel.findOne({ where: { organizationId }, order: [['sortOrder', 'ASC']] }));
    if (!def) throw new BadRequestException('No task statuses configured for this organization');
    return def;
  }

  private async resolveTaskType(organizationId: string, requestedTypeId?: string, isSubtask = false) {
    if (requestedTypeId) {
      const t = await this.taskTypeModel.findOne({
        where: { id: requestedTypeId, organizationId },
      });
      if (!t) throw new NotFoundException('Task type not found');
      return t;
    }
    const t =
      (await this.taskTypeModel.findOne({
        where: { organizationId, isSubtaskType: isSubtask },
      })) ??
      (await this.taskTypeModel.findOne({ where: { organizationId } }));
    if (!t) throw new BadRequestException('No task types configured for this organization');
    return t;
  }

  async findAll(
    actor: AuthenticatedUser,
    query: PaginationQueryDto & {
      projectId?: string;
      statusId?: string;
      priority?: string;
      taskTypeId?: string;
      assigneeId?: string;
      reporterId?: string;
      milestoneId?: string;
      labelId?: string;
      dueFilter?: 'overdue' | 'today' | 'upcoming';
      onlyRoot?: string;
    },
  ) {
    const { page, limit } = normalizePagination(query, 20);
    const where: Record<string, unknown> = { organizationId: actor.organizationId };

    if (query.projectId) {
      await this.projectsService.verifyProjectAccess(actor, query.projectId);
      where.projectId = query.projectId;
    }
    if (query.statusId) where.statusId = query.statusId;
    if (query.priority) where.priority = query.priority;
    if (query.taskTypeId) where.taskTypeId = query.taskTypeId;
    if (query.reporterId) where.reporterEmployeeId = query.reporterId;
    if (query.milestoneId) where.milestoneId = query.milestoneId;
    if (query.onlyRoot === 'true') where.parentTaskId = null;

    if (query.search) {
      where[Op.or as unknown as string] = [
        { taskKey: { [Op.like]: `%${query.search}%` } },
        { title: { [Op.like]: `%${query.search}%` } },
        { description: { [Op.like]: `%${query.search}%` } },
      ];
    }

    const todayStr = new Date().toISOString().slice(0, 10);
    if (query.dueFilter === 'overdue') {
      where.dueDate = { [Op.lt]: todayStr };
      where.completedAt = null;
    } else if (query.dueFilter === 'today') {
      where.dueDate = todayStr;
    } else if (query.dueFilter === 'upcoming') {
      where.dueDate = { [Op.gt]: todayStr };
    }

    const include: any[] = [
      { model: Project, attributes: ['id', 'name', 'projectKey'] },
      { model: TaskType, attributes: ['id', 'name', 'slug', 'icon', 'color'] },
      { model: TaskStatus, attributes: ['id', 'name', 'slug', 'category', 'color', 'isClosed'] },
      {
        model: Employee,
        as: 'primaryAssignee',
        attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
      },
      {
        model: Employee,
        as: 'assignees',
        attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
        ...(query.assigneeId ? { where: { id: query.assigneeId }, required: true } : {}),
      },
      {
        model: TaskLabel,
        attributes: ['id', 'name', 'color'],
        ...(query.labelId ? { where: { id: query.labelId }, required: true } : {}),
      },
      {
        model: Task,
        as: 'subtasks',
        attributes: ['id', 'statusId', 'completedAt'],
      },
    ];

    const allowedSort = ['taskNumber', 'title', 'priority', 'dueDate', 'createdAt', 'updatedAt'];
    const sortBy = allowedSort.includes(query.sortBy ?? '') ? query.sortBy! : 'createdAt';
    const sortOrder = (query.sortOrder ?? 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { rows, count } = await this.taskModel.findAndCountAll({
      where,
      include,
      order: [[sortBy, sortOrder]],
      limit,
      offset: (page - 1) * limit,
      distinct: true,
    });

    const items = rows.map((t) => {
      const subCount = t.subtasks?.length ?? 0;
      const subDone = (t.subtasks ?? []).filter((s) => Boolean(s.completedAt)).length;
      return {
        ...(t.toJSON() as unknown as Record<string, unknown>),
        subtaskCount: subCount,
        completedSubtaskCount: subDone,
        subtaskProgress: subCount > 0 ? Math.round((subDone / subCount) * 100) : 0,
      };
    });

    return buildPaginatedResult(items, count, page, limit);
  }

  async findOne(actor: AuthenticatedUser, id: string) {
    const task = await this.taskModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [
        { model: Project, attributes: ['id', 'name', 'projectKey', 'status'] },
        { model: TaskType, attributes: ['id', 'name', 'slug', 'icon', 'color', 'isSubtaskType'] },
        { model: TaskStatus, attributes: ['id', 'name', 'slug', 'category', 'color', 'isClosed'] },
        { model: ProjectMilestone, attributes: ['id', 'name', 'dueDate', 'status'] },
        {
          model: Employee,
          as: 'reporter',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        {
          model: Employee,
          as: 'primaryAssignee',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        {
          model: Employee,
          as: 'assignees',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl', 'userId'],
        },
        { model: TaskLabel, attributes: ['id', 'name', 'color'] },
        {
          model: Task,
          as: 'parentTask',
          attributes: ['id', 'taskKey', 'title'],
        },
        {
          model: Task,
          as: 'subtasks',
          include: [
            { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
            {
              model: Employee,
              as: 'primaryAssignee',
              attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
            },
          ],
        },
        {
          model: TaskChecklist,
          include: [{ model: TaskChecklistItem }],
        },
        {
          model: TaskWatcher,
          include: [{ model: User, attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] }],
        },
      ],
    });
    if (!task) throw new NotFoundException('Task not found');

    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    const dependencies = await this.dependencyModel.findAll({
      where: {
        organizationId: actor.organizationId,
        [Op.or]: [{ sourceTaskId: task.id }, { targetTaskId: task.id }],
      },
      include: [
        { model: Task, as: 'sourceTask', attributes: ['id', 'taskKey', 'title'] },
        { model: Task, as: 'targetTask', attributes: ['id', 'taskKey', 'title'] },
      ],
    });

    const subtasks = task.subtasks ?? [];
    const doneSubtasks = subtasks.filter((s) => s.status?.isClosed || Boolean(s.completedAt)).length;
    const allChecklistItems = (task.checklists ?? []).flatMap((c) => c.items ?? []);
    const doneChecklist = allChecklistItems.filter((i) => i.isCompleted).length;

    return {
      ...(task.toJSON() as unknown as Record<string, unknown>),
      dependencies,
      subtaskProgress: subtasks.length > 0 ? Math.round((doneSubtasks / subtasks.length) * 100) : 0,
      checklistProgress:
        allChecklistItems.length > 0 ? Math.round((doneChecklist / allChecklistItems.length) * 100) : 0,
    };
  }

  async create(actor: AuthenticatedUser, dto: CreateTaskDto) {
    await this.projectsService.verifyProjectAccess(actor, dto.projectId);

    if (dto.parentTaskId) {
      await this.validateParentTask(actor.organizationId, dto.projectId, dto.parentTaskId);
    }

    const [taskType, taskStatus] = await Promise.all([
      this.resolveTaskType(actor.organizationId, dto.taskTypeId, Boolean(dto.parentTaskId)),
      this.resolveDefaultStatus(actor.organizationId, dto.statusId),
    ]);

    let reporterEmployeeId = dto.reporterEmployeeId ?? null;
    if (!reporterEmployeeId) {
      const actorEmp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
      });
      reporterEmployeeId = actorEmp?.id ?? null;
    }

    const assigneeIds = Array.from(new Set(dto.assigneeIds ?? []));
    const primaryAssigneeId = dto.primaryAssigneeId ?? assigneeIds[0] ?? null;
    if (primaryAssigneeId && !assigneeIds.includes(primaryAssigneeId)) {
      assigneeIds.unshift(primaryAssigneeId);
    }

    // Validate assignees belong to organization and are active
    const assigneeEmployees =
      assigneeIds.length > 0
        ? await this.employeeModel.findAll({
            where: {
              id: { [Op.in]: assigneeIds },
              organizationId: actor.organizationId,
              employmentStatus: 'active',
            },
          })
        : [];
    if (assigneeEmployees.length !== assigneeIds.length) {
      throw new BadRequestException('All assignees must be active employees in your organization');
    }

    const created = await this.sequelize.transaction(async (transaction) => {
      const { taskNumber, taskKey } = await this.allocateTaskKey(
        actor.organizationId,
        dto.projectId,
        transaction,
      );

      const task = await this.taskModel.create(
        {
          organizationId: actor.organizationId,
          projectId: dto.projectId,
          taskNumber,
          taskKey,
          title: dto.title.trim(),
          description: dto.description ?? null,
          taskTypeId: taskType.id,
          statusId: taskStatus.id,
          priority: dto.priority ?? 'medium',
          reporterEmployeeId,
          primaryAssigneeId,
          parentTaskId: dto.parentTaskId ?? null,
          milestoneId: dto.milestoneId ?? null,
          startDate: dto.startDate ?? null,
          dueDate: dto.dueDate ?? null,
          estimatedHours: dto.estimatedHours ?? null,
          storyPoints: dto.storyPoints ?? null,
          acceptanceCriteria: dto.acceptanceCriteria ?? null,
          epicId: dto.epicId ?? null,
          completedAt: taskStatus.isClosed ? new Date() : null,
          createdBy: actor.userId,
          updatedBy: actor.userId,
        } as Task,
        { transaction },
      );

      if (assigneeIds.length > 0) {
        await this.taskAssigneeModel.bulkCreate(
          assigneeIds.map(
            (empId) =>
              ({
                organizationId: actor.organizationId,
                taskId: task.id,
                employeeId: empId,
                isPrimary: empId === primaryAssigneeId,
                assignedBy: actor.userId,
              }) as TaskAssignee,
          ),
          { transaction },
        );
      }

      if (dto.labelIds && dto.labelIds.length > 0) {
        const validLabels = await this.taskLabelModel.findAll({
          where: { id: { [Op.in]: dto.labelIds }, organizationId: actor.organizationId },
          transaction,
        });
        await this.taskLabelAssignmentModel.bulkCreate(
          validLabels.map((l) => ({ taskId: task.id, labelId: l.id }) as TaskLabelAssignment),
          { transaction },
        );
      }

      if (dto.checklistItems && dto.checklistItems.length > 0) {
        const checklist = await this.checklistModel.create(
          {
            organizationId: actor.organizationId,
            taskId: task.id,
            title: 'Checklist',
            createdBy: actor.userId,
          } as TaskChecklist,
          { transaction },
        );
        await this.checklistItemModel.bulkCreate(
          dto.checklistItems.map(
            (title, index) =>
              ({
                checklistId: checklist.id,
                title: title.trim(),
                isCompleted: false,
                sortOrder: index,
              }) as TaskChecklistItem,
          ),
          { transaction },
        );
      }

      // Auto-watch creator + explicit watchers
      const watcherIds = Array.from(new Set([actor.userId, ...(dto.watcherUserIds ?? [])]));
      await this.watcherModel.bulkCreate(
        watcherIds.map(
          (userId) =>
            ({
              organizationId: actor.organizationId,
              taskId: task.id,
              userId,
            }) as TaskWatcher,
        ),
        { transaction },
      );

      return task;
    });

    await this.taskHistoryService.record({
      organizationId: actor.organizationId,
      projectId: created.projectId,
      taskId: created.id,
      userId: actor.userId,
      actionType: dto.parentTaskId ? 'subtask_created' : 'task_created',
      summary: `Created ${created.taskKey}: ${created.title}`,
    });

    // Notify newly assigned employees
    for (const emp of assigneeEmployees) {
      if (emp.userId && emp.userId !== actor.userId) {
        await this.notificationsService.create({
          organizationId: actor.organizationId,
          userId: emp.userId,
          title: `Assigned to ${created.taskKey}`,
          message: `You were assigned to "${created.title}".`,
          type: 'info',
          link: `/tasks?taskId=${created.id}`,
        });
      }
    }

    return this.findOne(actor, created.id);
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateTaskDto) {
    const task = await this.taskModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [{ model: TaskStatus }],
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    if (dto.parentTaskId) {
      await this.validateParentTask(actor.organizationId, task.projectId, dto.parentTaskId, task.id);
    }

    const changes: Array<{ field: string; prev: string | null; next: string | null }> = [];
    if (dto.title && dto.title !== task.title) {
      changes.push({ field: 'title', prev: task.title, next: dto.title });
    }
    if (dto.priority && dto.priority !== task.priority) {
      changes.push({ field: 'priority', prev: task.priority, next: dto.priority });
    }
    if (dto.dueDate !== undefined && dto.dueDate !== task.dueDate) {
      changes.push({ field: 'dueDate', prev: task.dueDate, next: dto.dueDate });
    }

    let completedAt = task.completedAt;
    if (dto.statusId && dto.statusId !== task.statusId) {
      const nextStatus = await this.taskStatusModel.findOne({
        where: { id: dto.statusId, organizationId: actor.organizationId },
      });
      if (!nextStatus) throw new NotFoundException('Task status not found');
      completedAt = nextStatus.isClosed ? new Date() : null;
      changes.push({
        field: 'status',
        prev: task.status?.name ?? null,
        next: nextStatus.name,
      });
    }

    await this.sequelize.transaction(async (transaction) => {
      await task.update(
        {
          title: dto.title ? dto.title.trim() : task.title,
          description: dto.description !== undefined ? dto.description : task.description,
          taskTypeId: dto.taskTypeId ?? task.taskTypeId,
          statusId: dto.statusId ?? task.statusId,
          priority: dto.priority ?? task.priority,
          milestoneId: dto.milestoneId !== undefined ? dto.milestoneId : task.milestoneId,
          parentTaskId: dto.parentTaskId !== undefined ? dto.parentTaskId : task.parentTaskId,
          startDate: dto.startDate !== undefined ? dto.startDate : task.startDate,
          dueDate: dto.dueDate !== undefined ? dto.dueDate : task.dueDate,
          estimatedHours:
            dto.estimatedHours !== undefined ? dto.estimatedHours : task.estimatedHours,
          storyPoints: dto.storyPoints !== undefined ? dto.storyPoints : task.storyPoints,
          acceptanceCriteria:
            dto.acceptanceCriteria !== undefined ? dto.acceptanceCriteria : task.acceptanceCriteria,
          epicId: dto.epicId !== undefined ? dto.epicId : task.epicId,
          completedAt,
          updatedBy: actor.userId,
        },
        { transaction },
      );

      if (dto.labelIds !== undefined) {
        await this.taskLabelAssignmentModel.destroy({ where: { taskId: task.id }, transaction });
        if (dto.labelIds.length > 0) {
          const validLabels = await this.taskLabelModel.findAll({
            where: { id: { [Op.in]: dto.labelIds }, organizationId: actor.organizationId },
            transaction,
          });
          await this.taskLabelAssignmentModel.bulkCreate(
            validLabels.map((l) => ({ taskId: task.id, labelId: l.id }) as TaskLabelAssignment),
            { transaction },
          );
        }
      }
    });

    for (const c of changes) {
      await this.taskHistoryService.record({
        organizationId: actor.organizationId,
        projectId: task.projectId,
        taskId: task.id,
        userId: actor.userId,
        actionType: `${c.field}_changed`,
        fieldChanged: c.field,
        previousValue: c.prev,
        newValue: c.next,
        summary: `Changed ${c.field} on ${task.taskKey} from "${c.prev ?? 'none'}" to "${c.next ?? 'none'}"`,
      });
    }

    return this.findOne(actor, task.id);
  }

  async updateStatus(actor: AuthenticatedUser, id: string, statusId: string) {
    return this.update(actor, id, { statusId });
  }

  async updateAssignees(actor: AuthenticatedUser, id: string, dto: UpdateTaskAssigneesDto) {
    const task = await this.taskModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    const uniqueIds = Array.from(new Set(dto.assigneeIds));
    const primaryAssigneeId = dto.primaryAssigneeId ?? uniqueIds[0] ?? null;
    if (primaryAssigneeId && !uniqueIds.includes(primaryAssigneeId)) {
      uniqueIds.unshift(primaryAssigneeId);
    }

    const employees =
      uniqueIds.length > 0
        ? await this.employeeModel.findAll({
            where: {
              id: { [Op.in]: uniqueIds },
              organizationId: actor.organizationId,
              employmentStatus: 'active',
            },
          })
        : [];
    if (employees.length !== uniqueIds.length) {
      throw new BadRequestException('All assignees must be active employees in this organization');
    }

    const existing = await this.taskAssigneeModel.findAll({ where: { taskId: task.id } });
    const prevIds = new Set(existing.map((e) => e.employeeId));

    await this.sequelize.transaction(async (transaction) => {
      await this.taskAssigneeModel.destroy({ where: { taskId: task.id }, transaction });
      if (uniqueIds.length > 0) {
        await this.taskAssigneeModel.bulkCreate(
          uniqueIds.map(
            (empId) =>
              ({
                organizationId: actor.organizationId,
                taskId: task.id,
                employeeId: empId,
                isPrimary: empId === primaryAssigneeId,
                assignedBy: actor.userId,
              }) as TaskAssignee,
          ),
          { transaction },
        );
      }
      await task.update({ primaryAssigneeId, updatedBy: actor.userId }, { transaction });
    });

    const names = employees.map((e) => `${e.firstName} ${e.lastName}`).join(', ') || 'Unassigned';
    await this.taskHistoryService.record({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      userId: actor.userId,
      actionType: 'task_assigned',
      fieldChanged: 'assignees',
      newValue: names,
      summary: `Assigned ${task.taskKey} to ${names}`,
    });

    for (const emp of employees) {
      if (!prevIds.has(emp.id) && emp.userId && emp.userId !== actor.userId) {
        await this.notificationsService.create({
          organizationId: actor.organizationId,
          userId: emp.userId,
          title: `Assigned to ${task.taskKey}`,
          message: `You were assigned to "${task.title}".`,
          type: 'info',
          link: `/tasks?taskId=${task.id}`,
        });
      }
    }

    return this.findOne(actor, task.id);
  }

  async clone(actor: AuthenticatedUser, id: string) {
    const source = await this.taskModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [{ model: TaskLabel }],
    });
    if (!source) throw new NotFoundException('Task not found');

    return this.create(actor, {
      title: `${source.title} (Copy)`,
      projectId: source.projectId,
      taskTypeId: source.taskTypeId,
      priority: source.priority,
      description: source.description ?? undefined,
      milestoneId: source.milestoneId,
      estimatedHours: source.estimatedHours,
      labelIds: (source.labels ?? []).map((l) => l.id),
    });
  }

  async bulkUpdate(actor: AuthenticatedUser, dto: BulkTaskActionDto) {
    let updatedCount = 0;
    for (const taskId of dto.taskIds) {
      if (dto.statusId || dto.priority) {
        await this.update(actor, taskId, {
          statusId: dto.statusId,
          priority: dto.priority,
        });
      }
      if (dto.assigneeIds) {
        await this.updateAssignees(actor, taskId, { assigneeIds: dto.assigneeIds });
      }
      updatedCount += 1;
    }
    return { updatedCount };
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const task = await this.taskModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    await task.destroy();
    await this.taskHistoryService.record({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      userId: actor.userId,
      actionType: 'task_deleted',
      summary: `Deleted ${task.taskKey}: ${task.title}`,
    });
    return { deleted: true };
  }

  async findTrash(actor: AuthenticatedUser) {
    return this.taskModel.findAll({
      where: { organizationId: actor.organizationId, deletedAt: { [Op.ne]: null } },
      paranoid: false,
      attributes: [
        'id',
        'taskKey',
        'title',
        'priority',
        'dueDate',
        'projectId',
        'deletedAt',
        'createdAt',
      ],
      include: [{ model: Project, attributes: ['id', 'name', 'projectKey'], paranoid: false }],
      order: [['deletedAt', 'DESC']],
    });
  }

  async restore(actor: AuthenticatedUser, id: string) {
    const task = await this.taskModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!task) throw new NotFoundException('Task not found');
    if (!task.deletedAt) {
      throw new BadRequestException('Task is not in Trash');
    }

    await task.restore();

    await this.taskHistoryService.record({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      userId: actor.userId,
      actionType: 'task_restored',
      summary: `Restored ${task.taskKey}: ${task.title} from Trash`,
    });

    return this.findOne(actor, task.id);
  }

  async permanentDelete(actor: AuthenticatedUser, id: string) {
    const task = await this.taskModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!task) throw new NotFoundException('Task not found');

    await this.sequelize.transaction(async (transaction) => {
      const replacements = { taskId: task.id };

      await this.sequelize.query('DELETE FROM task_reminders WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM task_attachments WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query(
        'DELETE FROM comment_reactions WHERE comment_id IN (SELECT id FROM task_comments WHERE task_id = :taskId)',
        { replacements, transaction },
      );
      await this.sequelize.query('DELETE FROM task_comments WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query(
        'DELETE FROM task_checklist_items WHERE checklist_id IN (SELECT id FROM task_checklists WHERE task_id = :taskId)',
        { replacements, transaction },
      );
      await this.sequelize.query('DELETE FROM task_checklists WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM task_assignees WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM task_watchers WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query(
        'DELETE FROM task_dependencies WHERE source_task_id = :taskId OR target_task_id = :taskId',
        { replacements, transaction },
      );
      await this.sequelize.query('DELETE FROM task_label_assignments WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM task_histories WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM backlog_items WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM sprint_tasks WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM worklogs WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM active_timers WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('DELETE FROM dev_task_links WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('UPDATE project_activities SET task_id = NULL WHERE task_id = :taskId', {
        replacements,
        transaction,
      });
      await this.sequelize.query('UPDATE tasks SET parent_task_id = NULL WHERE parent_task_id = :taskId', {
        replacements,
        transaction,
      });

      await task.destroy({ force: true, transaction });
    });

    return { permanentlyDeleted: true, id: task.id };
  }

  // --- Subtasks ---
  async findSubtasks(actor: AuthenticatedUser, parentTaskId: string) {
    const parent = await this.taskModel.findOne({
      where: { id: parentTaskId, organizationId: actor.organizationId },
    });
    if (!parent) throw new NotFoundException('Parent task not found');
    await this.projectsService.verifyProjectAccess(actor, parent.projectId);

    return this.taskModel.findAll({
      where: { organizationId: actor.organizationId, parentTaskId },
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
  }

  async createSubtask(actor: AuthenticatedUser, parentTaskId: string, dto: Partial<CreateTaskDto> & { title: string }) {
    const parent = await this.taskModel.findOne({
      where: { id: parentTaskId, organizationId: actor.organizationId },
    });
    if (!parent) throw new NotFoundException('Parent task not found');

    return this.create(actor, {
      ...dto,
      title: dto.title,
      projectId: parent.projectId,
      parentTaskId: parent.id,
      priority: dto.priority ?? parent.priority,
    });
  }

  // --- Checklists ---
  async addChecklistItem(actor: AuthenticatedUser, taskId: string, dto: CreateChecklistItemDto) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    let checklist = dto.checklistId
      ? await this.checklistModel.findOne({ where: { id: dto.checklistId, taskId: task.id } })
      : await this.checklistModel.findOne({ where: { taskId: task.id } });

    if (!checklist) {
      checklist = await this.checklistModel.create({
        organizationId: actor.organizationId,
        taskId: task.id,
        title: 'Checklist',
        createdBy: actor.userId,
      } as TaskChecklist);
    }

    const count = await this.checklistItemModel.count({ where: { checklistId: checklist.id } });
    const item = await this.checklistItemModel.create({
      checklistId: checklist.id,
      title: dto.title.trim(),
      isCompleted: false,
      sortOrder: count,
    } as TaskChecklistItem);

    return item;
  }

  async updateChecklistItem(actor: AuthenticatedUser, itemId: string, dto: UpdateChecklistItemDto) {
    const item = await this.checklistItemModel.findByPk(itemId, {
      include: [{ model: TaskChecklist }],
    });
    if (!item || item.checklist.organizationId !== actor.organizationId) {
      throw new NotFoundException('Checklist item not found');
    }

    await item.update({
      title: dto.title ? dto.title.trim() : item.title,
      isCompleted: dto.isCompleted !== undefined ? dto.isCompleted : item.isCompleted,
      sortOrder: dto.sortOrder !== undefined ? dto.sortOrder : item.sortOrder,
      completedBy: dto.isCompleted === true ? actor.userId : dto.isCompleted === false ? null : item.completedBy,
      completedAt: dto.isCompleted === true ? new Date() : dto.isCompleted === false ? null : item.completedAt,
    });

    return item;
  }

  async deleteChecklistItem(actor: AuthenticatedUser, itemId: string) {
    const item = await this.checklistItemModel.findByPk(itemId, {
      include: [{ model: TaskChecklist }],
    });
    if (!item || item.checklist.organizationId !== actor.organizationId) {
      throw new NotFoundException('Checklist item not found');
    }
    await item.destroy();
    return { deleted: true };
  }

  // --- Dependencies / Linked Tasks with Circular Graph Prevention ---
  async getDependencies(actor: AuthenticatedUser, taskId: string) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');

    const links = await this.dependencyModel.findAll({
      where: {
        organizationId: actor.organizationId,
        [Op.or]: [{ sourceTaskId: taskId }, { targetTaskId: taskId }],
      },
      include: [
        {
          model: Task,
          as: 'sourceTask',
          attributes: ['id', 'taskKey', 'title', 'completedAt'],
          include: [{ model: TaskStatus, attributes: ['id', 'name', 'isClosed', 'color'] }],
        },
        {
          model: Task,
          as: 'targetTask',
          attributes: ['id', 'taskKey', 'title', 'completedAt'],
          include: [{ model: TaskStatus, attributes: ['id', 'name', 'isClosed', 'color'] }],
        },
      ],
    });

    // A task is blocked if an incomplete task blocks it or it depends_on / is blocked_by an incomplete task
    const isBlocked = links.some((l) => {
      if (l.linkType === 'blocks' && l.targetTaskId === taskId && !l.sourceTask?.status?.isClosed) {
        return true;
      }
      if (
        (l.linkType === 'blocked_by' || l.linkType === 'depends_on') &&
        l.sourceTaskId === taskId &&
        !l.targetTask?.status?.isClosed
      ) {
        return true;
      }
      return false;
    });

    return { items: links, isBlocked };
  }

  async addDependency(actor: AuthenticatedUser, sourceTaskId: string, dto: CreateTaskDependencyDto) {
    if (sourceTaskId === dto.targetTaskId) {
      throw new BadRequestException('A task cannot be linked to itself');
    }
    const [source, target] = await Promise.all([
      this.taskModel.findOne({ where: { id: sourceTaskId, organizationId: actor.organizationId } }),
      this.taskModel.findOne({ where: { id: dto.targetTaskId, organizationId: actor.organizationId } }),
    ]);
    if (!source || !target) throw new NotFoundException('Task not found in this organization');

    // Cycle detection for directed blocking/dependency edges
    if (['blocks', 'blocked_by', 'depends_on'].includes(dto.linkType)) {
      const orgLinks = await this.dependencyModel.findAll({
        where: {
          organizationId: actor.organizationId,
          linkType: { [Op.in]: ['blocks', 'blocked_by', 'depends_on'] },
        },
      });
      const adj = new Map<string, string[]>();
      const addEdge = (from: string, to: string) => {
        const list = adj.get(from) ?? [];
        list.push(to);
        adj.set(from, list);
      };
      for (const l of orgLinks) {
        if (l.linkType === 'blocks') addEdge(l.sourceTaskId, l.targetTaskId);
        else addEdge(l.targetTaskId, l.sourceTaskId);
      }
      const newFrom = dto.linkType === 'blocks' ? sourceTaskId : dto.targetTaskId;
      const newTo = dto.linkType === 'blocks' ? dto.targetTaskId : sourceTaskId;
      // Check if newFrom is already reachable from newTo -> adding newFrom->newTo would create a cycle
      const visited = new Set<string>();
      const stack = [newTo];
      while (stack.length > 0) {
        const curr = stack.pop()!;
        if (curr === newFrom) {
          throw new BadRequestException('Circular task dependency detected');
        }
        if (visited.has(curr)) continue;
        visited.add(curr);
        for (const nxt of adj.get(curr) ?? []) stack.push(nxt);
      }
    }

    const [link] = await this.dependencyModel.findOrCreate({
      where: { sourceTaskId, targetTaskId: dto.targetTaskId, linkType: dto.linkType },
      defaults: {
        organizationId: actor.organizationId,
        sourceTaskId,
        targetTaskId: dto.targetTaskId,
        linkType: dto.linkType,
        createdBy: actor.userId,
      } as TaskDependency,
    });
    return link;
  }

  async removeDependency(actor: AuthenticatedUser, dependencyId: string) {
    const dep = await this.dependencyModel.findOne({
      where: { id: dependencyId, organizationId: actor.organizationId },
    });
    if (!dep) throw new NotFoundException('Task link not found');
    await dep.destroy();
    return { deleted: true };
  }
}
