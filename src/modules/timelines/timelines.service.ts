import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskType } from '../task-types/models/task-type.model';
import { TaskDependency } from '../task-dependencies/models/task-dependency.model';
import { Project } from '../projects/models/project.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { Employee } from '../employees/models/employee.model';
import { ProjectsService } from '../projects/projects.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class TimelinesService {
  constructor(
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskDependency) private readonly dependencyModel: typeof TaskDependency,
    @InjectModel(ProjectMilestone) private readonly milestoneModel: typeof ProjectMilestone,
    private readonly projectsService: ProjectsService,
  ) {}

  async getTimeline(
    actor: AuthenticatedUser,
    query: { projectId?: string; assigneeId?: string; statusId?: string },
  ) {
    if (query.projectId) {
      await this.projectsService.verifyProjectAccess(actor, query.projectId);
    }

    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    if (query.projectId) where.projectId = query.projectId;
    if (query.assigneeId) where.primaryAssigneeId = query.assigneeId;
    if (query.statusId) where.statusId = query.statusId;

    const [tasks, milestones] = await Promise.all([
      this.taskModel.findAll({
        where,
        include: [
          { model: Project, attributes: ['id', 'name', 'projectKey'] },
          { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
          { model: TaskType, attributes: ['id', 'name', 'slug', 'color'] },
          { model: Employee, as: 'primaryAssignee', attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'] },
        ],
        order: [
          ['startDate', 'ASC'],
          ['dueDate', 'ASC'],
          ['createdAt', 'ASC'],
        ],
        limit: 200,
      }),
      this.milestoneModel.findAll({
        where: {
          organizationId: actor.organizationId,
          ...(query.projectId ? { projectId: query.projectId } : {}),
        },
        order: [['dueDate', 'ASC']],
      }),
    ]);

    const taskIds = tasks.map((t) => t.id);
    const dependencies =
      taskIds.length > 0
        ? await this.dependencyModel.findAll({
            where: {
              organizationId: actor.organizationId,
              sourceTaskId: { [Op.in]: taskIds },
              targetTaskId: { [Op.in]: taskIds },
            },
          })
        : [];

    return {
      tasks: tasks.map((t) => ({
        id: t.id,
        taskKey: t.taskKey,
        title: t.title,
        projectId: t.projectId,
        projectName: t.project?.name,
        isEpic: t.taskType?.slug === 'epic',
        epicId: t.epicId,
        startDate: t.startDate ?? t.createdAt.toISOString().slice(0, 10),
        dueDate: t.dueDate ?? t.startDate ?? t.createdAt.toISOString().slice(0, 10),
        status: t.status,
        priority: t.priority,
        assignee: t.primaryAssignee,
        progress: t.status?.isClosed ? 100 : t.status?.category === 'in_progress' ? 50 : t.status?.category === 'review' ? 80 : 0,
      })),
      milestones,
      dependencies,
    };
  }
}
