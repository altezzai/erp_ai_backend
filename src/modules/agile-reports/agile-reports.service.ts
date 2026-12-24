import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sprint } from '../sprints/models/sprint.model';
import { SprintTask } from '../sprints/models/sprint-task.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class AgileReportsService {
  constructor(
    @InjectModel(Sprint) private readonly sprintModel: typeof Sprint,
    @InjectModel(SprintTask) private readonly sprintTaskModel: typeof SprintTask,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskStatus) private readonly taskStatusModel: typeof TaskStatus,
    @InjectModel(Worklog) private readonly worklogModel: typeof Worklog,
  ) {}

  async getBurndown(actor: AuthenticatedUser, sprintId: string) {
    const sprint = await this.sprintModel.findOne({
      where: { id: sprintId, organizationId: actor.organizationId },
      include: [
        {
          model: SprintTask,
          include: [{ model: Task, include: [{ model: TaskStatus }] }],
        },
      ],
    });
    if (!sprint) throw new NotFoundException('Sprint not found');

    const start = new Date(sprint.startDate ?? sprint.createdAt.toISOString().slice(0, 10));
    const end = new Date(
      sprint.endDate ?? new Date(start.getTime() + 13 * 86400000).toISOString().slice(0, 10),
    );
    const totalDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000));
    const tasks = (sprint.sprintTasks ?? []).map((st) => st.task).filter(Boolean);
    const totalPoints = tasks.reduce((s, t) => s + (t.storyPoints ?? 1), 0);

    const points: Array<{ date: string; idealRemaining: number; actualRemaining: number; completedCumulative: number }> = [];
    const todayStr = new Date().toISOString().slice(0, 10);

    for (let d = 0; d <= totalDays; d++) {
      const curr = new Date(start.getTime() + d * 86400000);
      const dateStr = curr.toISOString().slice(0, 10);
      const idealRemaining = Math.max(0, Number((totalPoints - (totalPoints / totalDays) * d).toFixed(1)));

      // Only compute actual points up to today (do not invent future completions)
      const completedByDate =
        dateStr <= todayStr
          ? tasks
              .filter((t) => t.completedAt && t.completedAt.toISOString().slice(0, 10) <= dateStr)
              .reduce((s, t) => s + (t.storyPoints ?? 1), 0)
          : tasks
              .filter((t) => t.completedAt && t.completedAt.toISOString().slice(0, 10) <= todayStr)
              .reduce((s, t) => s + (t.storyPoints ?? 1), 0);

      points.push({
        date: dateStr,
        idealRemaining,
        actualRemaining: Math.max(0, Number((totalPoints - completedByDate).toFixed(1))),
        completedCumulative: Number(completedByDate.toFixed(1)),
      });
    }

    return {
      sprint: { id: sprint.id, name: sprint.name, startDate: sprint.startDate, endDate: sprint.endDate },
      totalPoints,
      series: points,
    };
  }

  async getVelocity(actor: AuthenticatedUser, boardId?: string, projectId?: string) {
    const where: Record<string, unknown> = {
      organizationId: actor.organizationId,
      status: { [Op.in]: ['completed', 'active'] },
    };
    if (boardId) where.boardId = boardId;
    if (projectId) where.projectId = projectId;

    const sprints = await this.sprintModel.findAll({
      where,
      order: [['createdAt', 'ASC']],
      limit: 12,
    });

    const items = sprints.map((s) => ({
      sprintId: s.id,
      name: s.name,
      status: s.status,
      committedPoints: s.committedPoints,
      completedPoints: s.completedPoints,
    }));

    const completedSprints = items.filter((i) => i.status === 'completed');
    const averageVelocity =
      completedSprints.length > 0
        ? Number(
            (
              completedSprints.reduce((s, i) => s + i.completedPoints, 0) / completedSprints.length
            ).toFixed(1),
          )
        : 0;

    return { items, averageVelocity };
  }

  async getCumulativeFlow(actor: AuthenticatedUser, projectId?: string) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    if (projectId) where.projectId = projectId;

    const [statuses, tasks] = await Promise.all([
      this.taskStatusModel.findAll({
        where: { organizationId: actor.organizationId },
        order: [['sortOrder', 'ASC']],
      }),
      this.taskModel.findAll({ where, attributes: ['id', 'statusId', 'createdAt', 'completedAt'] }),
    ]);

    return statuses.map((s) => ({
      statusId: s.id,
      name: s.name,
      color: s.color,
      category: s.category,
      count: tasks.filter((t) => t.statusId === s.id).length,
    }));
  }

  async getCycleAndLeadTime(actor: AuthenticatedUser, projectId?: string) {
    const where: Record<string, unknown> = {
      organizationId: actor.organizationId,
      completedAt: { [Op.ne]: null },
    };
    if (projectId) where.projectId = projectId;

    const completed = await this.taskModel.findAll({
      where,
      attributes: ['id', 'taskKey', 'title', 'createdAt', 'startedAt', 'completedAt', 'estimatedHours'],
      order: [['completedAt', 'DESC']],
      limit: 100,
    });

    const items = completed.map((t) => {
      const doneMs = t.completedAt!.getTime();
      const leadHours = Number(((doneMs - t.createdAt.getTime()) / 3600000).toFixed(1));
      const cycleStart = t.startedAt ?? t.createdAt;
      const cycleHours = Number(((doneMs - cycleStart.getTime()) / 3600000).toFixed(1));
      return {
        taskId: t.id,
        taskKey: t.taskKey,
        title: t.title,
        leadTimeHours: Math.max(0, leadHours),
        cycleTimeHours: Math.max(0, cycleHours),
        completedAt: t.completedAt,
      };
    });

    const avgLeadHours =
      items.length > 0 ? Number((items.reduce((s, i) => s + i.leadTimeHours, 0) / items.length).toFixed(1)) : 0;
    const avgCycleHours =
      items.length > 0 ? Number((items.reduce((s, i) => s + i.cycleTimeHours, 0) / items.length).toFixed(1)) : 0;

    return { items, averageLeadTimeHours: avgLeadHours, averageCycleTimeHours: avgCycleHours };
  }

  async getEstimatedVsActual(actor: AuthenticatedUser, projectId?: string) {
    const taskWhere: Record<string, unknown> = { organizationId: actor.organizationId };
    if (projectId) taskWhere.projectId = projectId;

    const [tasks, logs] = await Promise.all([
      this.taskModel.findAll({
        where: taskWhere,
        attributes: ['id', 'taskKey', 'title', 'estimatedHours'],
        limit: 100,
      }),
      this.worklogModel.findAll({
        where: {
          organizationId: actor.organizationId,
          ...(projectId ? { projectId } : {}),
        },
        attributes: ['taskId', 'durationMinutes', 'isBillable'],
      }),
    ]);

    const spentByTask = new Map<string, number>();
    for (const l of logs) {
      spentByTask.set(l.taskId, (spentByTask.get(l.taskId) ?? 0) + l.durationMinutes);
    }

    const items = tasks
      .filter((t) => (t.estimatedHours ?? 0) > 0 || spentByTask.has(t.id))
      .map((t) => ({
        taskId: t.id,
        taskKey: t.taskKey,
        title: t.title,
        estimatedHours: t.estimatedHours ?? 0,
        actualHours: Number(((spentByTask.get(t.id) ?? 0) / 60).toFixed(2)),
      }));

    return {
      items,
      totalEstimatedHours: Number(items.reduce((s, i) => s + i.estimatedHours, 0).toFixed(1)),
      totalActualHours: Number(items.reduce((s, i) => s + i.actualHours, 0).toFixed(1)),
    };
  }
}
