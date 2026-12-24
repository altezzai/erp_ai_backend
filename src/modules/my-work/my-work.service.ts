import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Employee } from '../employees/models/employee.model';
import { Task } from '../tasks/models/task.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskType } from '../task-types/models/task-type.model';
import { Project } from '../projects/models/project.model';
import { ProjectMember } from '../project-members/models/project-member.model';
import { TaskHistory } from '../task-history/models/task-history.model';
import { User } from '../users/models/user.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class MyWorkService {
  constructor(
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskAssignee) private readonly taskAssigneeModel: typeof TaskAssignee,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(ProjectMember) private readonly projectMemberModel: typeof ProjectMember,
    @InjectModel(TaskHistory) private readonly taskHistoryModel: typeof TaskHistory,
  ) {}

  private async getEmployeeForUser(actor: AuthenticatedUser) {
    return this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
  }

  private async getAssignedTaskIds(organizationId: string, employeeId: string): Promise<string[]> {
    const rows = await this.taskAssigneeModel.findAll({
      where: { organizationId, employeeId },
      attributes: ['taskId'],
    });
    return Array.from(new Set(rows.map((r) => r.taskId)));
  }

  async getSummary(actor: AuthenticatedUser) {
    const emp = await this.getEmployeeForUser(actor);
    if (!emp) {
      return {
        stats: { assigned: 0, dueToday: 0, upcoming: 0, overdue: 0, awaitingReview: 0, completed: 0 },
        recentlyAssigned: [],
        recentlyUpdated: [],
        recentActivity: [],
      };
    }

    const taskIds = await this.getAssignedTaskIds(actor.organizationId, emp.id);
    const todayStr = new Date().toISOString().slice(0, 10);

    const tasks =
      taskIds.length > 0
        ? await this.taskModel.findAll({
            where: { organizationId: actor.organizationId, id: { [Op.in]: taskIds } },
            include: [
              { model: Project, attributes: ['id', 'name', 'projectKey'] },
              { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
              { model: TaskType, attributes: ['id', 'name', 'icon', 'color'] },
            ],
            order: [['updatedAt', 'DESC']],
          })
        : [];

    const openTasks = tasks.filter((t) => !t.status?.isClosed);
    const dueToday = openTasks.filter((t) => t.dueDate === todayStr).length;
    const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < todayStr).length;
    const upcoming = openTasks.filter((t) => t.dueDate && t.dueDate > todayStr).length;
    const awaitingReview = openTasks.filter((t) => t.status?.category === 'review').length;
    const completed = tasks.filter((t) => t.status?.category === 'done').length;

    const recentActivity =
      taskIds.length > 0
        ? await this.taskHistoryModel.findAll({
            where: { organizationId: actor.organizationId, taskId: { [Op.in]: taskIds } },
            include: [{ model: User, as: 'user', attributes: ['id', 'firstName', 'lastName'] }],
            order: [['createdAt', 'DESC']],
            limit: 10,
          })
        : [];

    return {
      stats: {
        assigned: tasks.length,
        dueToday,
        upcoming,
        overdue,
        awaitingReview,
        completed,
      },
      recentlyAssigned: [...tasks]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 6),
      recentlyUpdated: tasks.slice(0, 6),
      recentActivity,
    };
  }

  async getMyTasks(actor: AuthenticatedUser, filter?: string) {
    const emp = await this.getEmployeeForUser(actor);
    if (!emp) return [];

    const taskIds = await this.getAssignedTaskIds(actor.organizationId, emp.id);
    if (taskIds.length === 0) return [];

    const tasks = await this.taskModel.findAll({
      where: { organizationId: actor.organizationId, id: { [Op.in]: taskIds } },
      include: [
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: TaskStatus, attributes: ['id', 'name', 'slug', 'category', 'color', 'isClosed'] },
        { model: TaskType, attributes: ['id', 'name', 'icon', 'color'] },
        {
          model: Employee,
          as: 'primaryAssignee',
          attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
        },
      ],
      order: [
        ['dueDate', 'ASC'],
        ['updatedAt', 'DESC'],
      ],
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    switch (filter) {
      case 'todo':
        return tasks.filter((t) => t.status?.category === 'todo');
      case 'in_progress':
        return tasks.filter((t) => t.status?.category === 'in_progress');
      case 'in_review':
        return tasks.filter((t) => t.status?.category === 'review');
      case 'completed':
        return tasks.filter((t) => t.status?.category === 'done');
      case 'overdue':
        return tasks.filter((t) => !t.status?.isClosed && t.dueDate && t.dueDate < todayStr);
      case 'due_today':
        return tasks.filter((t) => !t.status?.isClosed && t.dueDate === todayStr);
      default:
        return tasks;
    }
  }

  async getMyProjects(actor: AuthenticatedUser) {
    const emp = await this.getEmployeeForUser(actor);
    if (!emp) return [];

    const memberships = await this.projectMemberModel.findAll({
      where: { organizationId: actor.organizationId, employeeId: emp.id },
      include: [
        {
          model: Project,
          where: { status: { [Op.ne]: 'archived' } },
          attributes: ['id', 'name', 'projectKey', 'status', 'priority', 'endDate', 'description'],
        },
      ],
    });

    return memberships.map((m) => ({
      ...(m.project.toJSON() as unknown as Record<string, unknown>),
      myProjectRole: m.projectRole,
    }));
  }
}
