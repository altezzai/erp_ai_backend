import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { WhereOptions } from 'sequelize';
import { ProjectActivity } from './models/project-activity.model';
import { User } from '../users/models/user.model';
import { Task } from '../tasks/models/task.model';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export interface LogProjectActivityInput {
  organizationId: string;
  projectId: string;
  taskId?: string | null;
  userId?: string | null;
  activityType: string;
  summary: string;
  metadata?: Record<string, unknown> | null;
}

@Injectable()
export class ProjectActivityService {
  constructor(
    @InjectModel(ProjectActivity)
    private readonly activityModel: typeof ProjectActivity,
  ) {}

  async log(input: LogProjectActivityInput) {
    return this.activityModel.create({
      organizationId: input.organizationId,
      projectId: input.projectId,
      taskId: input.taskId ?? null,
      userId: input.userId ?? null,
      activityType: input.activityType,
      summary: input.summary,
      metadata: input.metadata ?? null,
    } as ProjectActivity);
  }

  async findForProject(
    organizationId: string,
    projectId: string,
    query: PaginationQueryDto & { activityType?: string; userId?: string },
  ) {
    const { page, limit } = normalizePagination(query, 20);
    const where: WhereOptions<ProjectActivity> = { organizationId, projectId };
    if (query.activityType) where.activityType = query.activityType;
    if (query.userId) where.userId = query.userId;

    const { rows, count } = await this.activityModel.findAndCountAll({
      where,
      include: [
        { model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] },
        { model: Task, as: 'task', attributes: ['id', 'taskKey', 'title'] },
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });

    return buildPaginatedResult(rows, count, page, limit);
  }
}
