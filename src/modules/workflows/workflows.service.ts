import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Workflow } from './models/workflow.model';
import { WorkflowTransition } from './models/workflow-transition.model';
import { WorkflowAssignment } from './models/workflow-assignment.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskHistoryService } from '../task-history/task-history.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class WorkflowsService {
  constructor(
    @InjectModel(Workflow) private readonly workflowModel: typeof Workflow,
    @InjectModel(WorkflowTransition) private readonly transitionModel: typeof WorkflowTransition,
    @InjectModel(WorkflowAssignment) private readonly assignmentModel: typeof WorkflowAssignment,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskStatus) private readonly taskStatusModel: typeof TaskStatus,
    private readonly taskHistoryService: TaskHistoryService,
  ) {}

  findAll(organizationId: string) {
    return this.workflowModel.findAll({
      where: { organizationId },
      include: [
        {
          model: WorkflowTransition,
          include: [
            { model: TaskStatus, as: 'fromStatus', attributes: ['id', 'name', 'color'] },
            { model: TaskStatus, as: 'toStatus', attributes: ['id', 'name', 'color'] },
          ],
        },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  async findOne(organizationId: string, id: string) {
    const wf = await this.workflowModel.findOne({
      where: { id, organizationId },
      include: [
        {
          model: WorkflowTransition,
          include: [
            { model: TaskStatus, as: 'fromStatus', attributes: ['id', 'name', 'color'] },
            { model: TaskStatus, as: 'toStatus', attributes: ['id', 'name', 'color'] },
          ],
        },
      ],
    });
    if (!wf) throw new NotFoundException('Workflow not found');
    return wf;
  }

  async create(actor: AuthenticatedUser, dto: { name: string; description?: string; isDefault?: boolean }) {
    return this.workflowModel.create({
      organizationId: actor.organizationId,
      name: dto.name.trim(),
      description: dto.description ?? null,
      version: 1,
      status: 'active',
      isDefault: dto.isDefault ?? false,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as Workflow);
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: { name?: string; description?: string; status?: 'active' | 'inactive' },
  ) {
    const wf = await this.findOne(actor.organizationId, id);
    await wf.update({
      name: dto.name ? dto.name.trim() : wf.name,
      description: dto.description !== undefined ? dto.description : wf.description,
      status: dto.status ?? wf.status,
      version: wf.version + 1,
      updatedBy: actor.userId,
    });
    return this.findOne(actor.organizationId, wf.id);
  }

  async addTransition(
    actor: AuthenticatedUser,
    workflowId: string,
    dto: {
      name: string;
      fromStatusId: string;
      toStatusId: string;
      allowedRoleSlugs?: string[];
      requiredPermission?: string | null;
      requireComment?: boolean;
      requireApproval?: boolean;
    },
  ) {
    const wf = await this.findOne(actor.organizationId, workflowId);
    if (dto.fromStatusId === dto.toStatusId) {
      throw new BadRequestException('Source and destination statuses must be different');
    }

    const [transition] = await this.transitionModel.findOrCreate({
      where: {
        workflowId: wf.id,
        fromStatusId: dto.fromStatusId,
        toStatusId: dto.toStatusId,
      },
      defaults: {
        organizationId: actor.organizationId,
        workflowId: wf.id,
        name: dto.name.trim(),
        fromStatusId: dto.fromStatusId,
        toStatusId: dto.toStatusId,
        allowedRoleSlugs: dto.allowedRoleSlugs ?? [],
        requiredPermission: dto.requiredPermission ?? null,
        requireComment: dto.requireComment ?? false,
        requireApproval: dto.requireApproval ?? false,
      } as WorkflowTransition,
    });
    return transition;
  }

  async assignToProject(
    actor: AuthenticatedUser,
    workflowId: string,
    projectId: string,
    taskTypeId?: string | null,
  ) {
    await this.findOne(actor.organizationId, workflowId);
    const existing = await this.assignmentModel.findOne({
      where: {
        organizationId: actor.organizationId,
        projectId,
        taskTypeId: taskTypeId ?? null,
      },
    });
    if (existing) {
      await existing.update({ workflowId });
      return existing;
    }
    return this.assignmentModel.create({
      organizationId: actor.organizationId,
      workflowId,
      projectId,
      taskTypeId: taskTypeId ?? null,
    } as WorkflowAssignment);
  }

  /**
   * Validates whether a task is permitted to transition from its current status
   * to `targetStatusId` according to an assigned workflow (if one is assigned).
   */
  async validateTransition(
    actor: AuthenticatedUser,
    task: Task,
    targetStatusId: string,
    comment?: string,
  ): Promise<void> {
    if (task.statusId === targetStatusId) return;

    // Look for explicit project+taskType assignment, then project-wide assignment
    const assignment =
      (await this.assignmentModel.findOne({
        where: {
          organizationId: actor.organizationId,
          projectId: task.projectId,
          taskTypeId: task.taskTypeId,
        },
        include: [{ model: Workflow, where: { status: 'active' } }],
      })) ??
      (await this.assignmentModel.findOne({
        where: {
          organizationId: actor.organizationId,
          projectId: task.projectId,
          taskTypeId: null,
        },
        include: [{ model: Workflow, where: { status: 'active' } }],
      }));

    if (!assignment) {
      // No strict workflow explicitly assigned to this project -> allow standard status updates
      return;
    }

    const transition = await this.transitionModel.findOne({
      where: {
        workflowId: assignment.workflowId,
        fromStatusId: task.statusId,
        toStatusId: targetStatusId,
      },
    });

    if (!transition) {
      throw new BadRequestException(
        `Status transition is not permitted by assigned workflow "${assignment.workflow.name}"`,
      );
    }

    if (!actor.isSuperAdmin && transition.allowedRoleSlugs.length > 0) {
      const hasAllowedRole = actor.roles.some((r) => transition.allowedRoleSlugs.includes(r));
      if (!hasAllowedRole) {
        throw new ForbiddenException(
          `Transition "${transition.name}" requires one of roles: ${transition.allowedRoleSlugs.join(', ')}`,
        );
      }
    }

    if (!actor.isSuperAdmin && transition.requiredPermission && !actor.permissions.includes(transition.requiredPermission)) {
      throw new ForbiddenException(
        `Transition "${transition.name}" requires permission "${transition.requiredPermission}"`,
      );
    }

    if (transition.requireComment && (!comment || !comment.trim())) {
      throw new BadRequestException(`Transition "${transition.name}" requires a comment`);
    }
  }

  async executeTaskTransition(
    actor: AuthenticatedUser,
    taskId: string,
    toStatusId: string,
    comment?: string,
  ) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
      include: [{ model: TaskStatus }],
    });
    if (!task) throw new NotFoundException('Task not found');

    await this.validateTransition(actor, task, toStatusId, comment);

    const nextStatus = await this.taskStatusModel.findOne({
      where: { id: toStatusId, organizationId: actor.organizationId },
    });
    if (!nextStatus) throw new NotFoundException('Target status not found');

    const now = new Date();
    const prevName = task.status?.name ?? 'Unknown';
    await task.update({
      statusId: nextStatus.id,
      startedAt: !task.startedAt && nextStatus.category === 'in_progress' ? now : task.startedAt,
      completedAt: nextStatus.isClosed ? now : null,
      updatedBy: actor.userId,
    });

    await this.taskHistoryService.record({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      userId: actor.userId,
      actionType: 'workflow_transition',
      fieldChanged: 'status',
      previousValue: prevName,
      newValue: nextStatus.name,
      summary: `Transitioned ${task.taskKey} from "${prevName}" to "${nextStatus.name}"${comment ? ` (${comment})` : ''}`,
    });

    return task;
  }
}
