import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Project } from '../projects/models/project.model';
import { Sprint } from '../sprints/models/sprint.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { Employee } from '../employees/models/employee.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

export interface CalendarEvent {
  id: string;
  eventType: 'task' | 'sprint' | 'milestone';
  title: string;
  startDate: string;
  endDate: string;
  color: string;
  projectId: string;
  projectKey?: string;
  entityId: string;
  status?: string;
  isOverdue?: boolean;
}

@Injectable()
export class CalendarsService {
  constructor(
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(Sprint) private readonly sprintModel: typeof Sprint,
    @InjectModel(ProjectMilestone) private readonly milestoneModel: typeof ProjectMilestone,
  ) {}

  async getEvents(
    actor: AuthenticatedUser,
    query: { from?: string; to?: string; projectId?: string; employeeId?: string; statusId?: string },
  ): Promise<CalendarEvent[]> {
    const todayStr = new Date().toISOString().slice(0, 10);
    const taskWhere: Record<string, unknown> = {
      organizationId: actor.organizationId,
      [Op.or as unknown as string]: [
        { dueDate: { [Op.ne]: null } },
        { startDate: { [Op.ne]: null } },
      ],
    };
    if (query.projectId) taskWhere.projectId = query.projectId;
    if (query.employeeId) taskWhere.primaryAssigneeId = query.employeeId;
    if (query.statusId) taskWhere.statusId = query.statusId;

    const sprintWhere: Record<string, unknown> = {
      organizationId: actor.organizationId,
      startDate: { [Op.ne]: null },
      endDate: { [Op.ne]: null },
    };
    if (query.projectId) sprintWhere.projectId = query.projectId;

    const msWhere: Record<string, unknown> = {
      organizationId: actor.organizationId,
      dueDate: { [Op.ne]: null },
    };
    if (query.projectId) msWhere.projectId = query.projectId;

    const [tasks, sprints, milestones] = await Promise.all([
      this.taskModel.findAll({
        where: taskWhere,
        include: [
          { model: Project, attributes: ['id', 'projectKey', 'name'] },
          { model: TaskStatus, attributes: ['id', 'name', 'color', 'isClosed'] },
          { model: Employee, as: 'primaryAssignee', attributes: ['id', 'firstName', 'lastName'] },
        ],
        limit: 300,
      }),
      this.sprintModel.findAll({
        where: sprintWhere,
        include: [{ model: Project, attributes: ['id', 'projectKey'] }],
        limit: 100,
      }),
      this.milestoneModel.findAll({
        where: msWhere,
        include: [{ model: Project, attributes: ['id', 'projectKey'] }],
        limit: 100,
      }),
    ]);

    const events: CalendarEvent[] = [];

    for (const t of tasks) {
      const start = t.startDate ?? t.dueDate!;
      const end = t.dueDate ?? t.startDate!;
      if (query.from && end < query.from) continue;
      if (query.to && start > query.to) continue;
      const isOverdue = Boolean(!t.status?.isClosed && t.dueDate && t.dueDate < todayStr);
      events.push({
        id: `task-${t.id}`,
        eventType: 'task',
        title: `${t.taskKey}: ${t.title}`,
        startDate: start,
        endDate: end,
        color: isOverdue ? '#EF4444' : t.status?.color ?? '#3985E8',
        projectId: t.projectId,
        projectKey: t.project?.projectKey,
        entityId: t.id,
        status: t.status?.name,
        isOverdue,
      });
    }

    for (const s of sprints) {
      if (query.from && s.endDate! < query.from) continue;
      if (query.to && s.startDate! > query.to) continue;
      events.push({
        id: `sprint-${s.id}`,
        eventType: 'sprint',
        title: `Sprint: ${s.name}`,
        startDate: s.startDate!,
        endDate: s.endDate!,
        color: '#635BDB',
        projectId: s.projectId,
        projectKey: s.project?.projectKey,
        entityId: s.id,
        status: s.status,
      });
    }

    for (const m of milestones) {
      const start = m.startDate ?? m.dueDate!;
      const end = m.dueDate!;
      if (query.from && end < query.from) continue;
      if (query.to && start > query.to) continue;
      events.push({
        id: `milestone-${m.id}`,
        eventType: 'milestone',
        title: `Milestone: ${m.name}`,
        startDate: start,
        endDate: end,
        color: '#14B8A6',
        projectId: m.projectId,
        projectKey: m.project?.projectKey,
        entityId: m.id,
        status: m.status,
      });
    }

    return events.sort((a, b) => a.startDate.localeCompare(b.startDate));
  }
}
