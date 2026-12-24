import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { ProjectMilestone } from './models/project-milestone.model';
import { Employee } from '../employees/models/employee.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { ProjectsService } from '../projects/projects.service';
import { ProjectActivityService } from '../project-activity/project-activity.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CreateMilestoneDto, UpdateMilestoneDto } from './dto/milestone.dto';

@Injectable()
export class ProjectMilestonesService {
  constructor(
    @InjectModel(ProjectMilestone) private readonly milestoneModel: typeof ProjectMilestone,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    private readonly projectsService: ProjectsService,
    private readonly projectActivityService: ProjectActivityService,
  ) {}

  async findForProject(actor: AuthenticatedUser, projectId: string) {
    await this.projectsService.verifyProjectAccess(actor, projectId);
    const milestones = await this.milestoneModel.findAll({
      where: { organizationId: actor.organizationId, projectId },
      include: [
        {
          model: Employee,
          as: 'owner',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
      ],
      order: [['dueDate', 'ASC']],
    });

    const ids = milestones.map((m) => m.id);
    const tasks =
      ids.length > 0
        ? await this.taskModel.findAll({
            where: { organizationId: actor.organizationId, milestoneId: { [Op.in]: ids } },
            attributes: ['milestoneId'],
            include: [{ model: TaskStatus, attributes: ['category'] }],
          })
        : [];

    const statsMap = new Map<string, { total: number; completed: number }>();
    for (const t of tasks) {
      if (!t.milestoneId || t.status?.category === 'cancelled') continue;
      const entry = statsMap.get(t.milestoneId) ?? { total: 0, completed: 0 };
      entry.total += 1;
      if (t.status?.category === 'done') entry.completed += 1;
      statsMap.set(t.milestoneId, entry);
    }

    return milestones.map((m) => {
      const s = statsMap.get(m.id) ?? { total: 0, completed: 0 };
      return {
        ...(m.toJSON() as unknown as Record<string, unknown>),
        taskCount: s.total,
        completedTaskCount: s.completed,
        progress: s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0,
      };
    });
  }

  async create(actor: AuthenticatedUser, projectId: string, dto: CreateMilestoneDto) {
    await this.projectsService.verifyProjectAccess(actor, projectId);
    const milestone = await this.milestoneModel.create({
      organizationId: actor.organizationId,
      projectId,
      name: dto.name.trim(),
      description: dto.description ?? null,
      startDate: dto.startDate ?? null,
      dueDate: dto.dueDate ?? null,
      status: dto.status ?? 'upcoming',
      ownerEmployeeId: dto.ownerEmployeeId ?? null,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as ProjectMilestone);

    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId,
      userId: actor.userId,
      activityType: 'milestone_created',
      summary: `Created milestone "${milestone.name}"`,
    });

    return milestone;
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateMilestoneDto) {
    const milestone = await this.milestoneModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!milestone) throw new NotFoundException('Milestone not found');

    await milestone.update({ ...dto, updatedBy: actor.userId });
    await this.projectActivityService.log({
      organizationId: actor.organizationId,
      projectId: milestone.projectId,
      userId: actor.userId,
      activityType: 'milestone_updated',
      summary: `Updated milestone "${milestone.name}" (${milestone.status})`,
    });
    return milestone;
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const milestone = await this.milestoneModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!milestone) throw new NotFoundException('Milestone not found');

    await milestone.destroy();
    return { deleted: true };
  }
}
