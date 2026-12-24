import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Employee } from '../employees/models/employee.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { ProjectActivity } from '../project-activity/models/project-activity.model';
import { User } from '../users/models/user.model';
import { ProjectsService } from '../projects/projects.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class ProjectDashboardService {
  constructor(
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(ProjectMilestone) private readonly milestoneModel: typeof ProjectMilestone,
    @InjectModel(ProjectActivity) private readonly activityModel: typeof ProjectActivity,
    private readonly projectsService: ProjectsService,
  ) {}

  async getDashboard(actor: AuthenticatedUser, projectId: string) {
    const project = await this.projectsService.findOne(actor, projectId);
    const todayStr = new Date().toISOString().slice(0, 10);

    const [tasks, milestones, recentActivities] = await Promise.all([
      this.taskModel.findAll({
        where: { organizationId: actor.organizationId, projectId },
        include: [
          { model: TaskStatus, attributes: ['id', 'name', 'category', 'color', 'isClosed'] },
          {
            model: Employee,
            as: 'primaryAssignee',
            attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'],
          },
        ],
        order: [['dueDate', 'ASC']],
      }),
      this.milestoneModel.findAll({
        where: { organizationId: actor.organizationId, projectId },
        include: [{ model: Employee, as: 'owner', attributes: ['id', 'firstName', 'lastName'] }],
        order: [['dueDate', 'ASC']],
      }),
      this.activityModel.findAll({
        where: { organizationId: actor.organizationId, projectId },
        include: [
          { model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'avatarUrl'] },
          { model: Task, as: 'task', attributes: ['id', 'taskKey', 'title'] },
        ],
        order: [['createdAt', 'DESC']],
        limit: 12,
      }),
    ]);

    // Exclude cancelled tasks from completion ratio
    const activeTasks = tasks.filter((t) => t.status?.category !== 'cancelled');
    const totalTasks = activeTasks.length;
    const completedTasks = activeTasks.filter((t) => t.status?.category === 'done').length;
    const inProgressTasks = activeTasks.filter(
      (t) => t.status?.category === 'in_progress' || t.status?.category === 'review',
    ).length;
    const pendingTasks = activeTasks.filter(
      (t) => t.status?.category === 'todo' || t.status?.category === 'blocked',
    ).length;
    const overdueTasks = activeTasks.filter(
      (t) => !t.status?.isClosed && t.dueDate && t.dueDate < todayStr,
    ).length;
    const highPriorityTasks = activeTasks.filter(
      (t) => !t.status?.isClosed && (t.priority === 'high' || t.priority === 'highest'),
    ).length;

    const progress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    // Status distribution
    const statusMap = new Map<string, { name: string; color: string; count: number }>();
    for (const t of activeTasks) {
      const key = t.status?.id ?? 'unknown';
      const existing = statusMap.get(key) ?? {
        name: t.status?.name ?? 'Unknown',
        color: t.status?.color ?? '#788096',
        count: 0,
      };
      existing.count += 1;
      statusMap.set(key, existing);
    }

    const upcomingDeadlines = activeTasks
      .filter((t) => !t.status?.isClosed && t.dueDate)
      .slice(0, 6);

    return {
      project,
      stats: {
        totalTasks,
        completedTasks,
        inProgressTasks,
        pendingTasks,
        overdueTasks,
        highPriorityTasks,
        progress,
      },
      statusDistribution: Array.from(statusMap.values()),
      upcomingDeadlines,
      milestones,
      recentActivities,
      timelinePlaceholder: {
        enabled: false,
        label: 'Interactive Gantt & Sprint Timeline (Level 3)',
      },
    };
  }
}
