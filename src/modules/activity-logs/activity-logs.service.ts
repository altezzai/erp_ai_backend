import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { WhereOptions } from 'sequelize';
import { ActivityLog } from './models/activity-log.model';
import { User } from '../users/models/user.model';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export interface CreateActivityLogInput {
  organizationId: string;
  actorUserId?: string | null;
  entityType: string;
  entityId?: string | null;
  action: string;
  summary: string;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

@Injectable()
export class ActivityLogsService {
  constructor(
    @InjectModel(ActivityLog)
    private readonly activityLogModel: typeof ActivityLog,
  ) {}

  async log(input: CreateActivityLogInput): Promise<ActivityLog> {
    return this.activityLogModel.create({
      organizationId: input.organizationId,
      actorUserId: input.actorUserId ?? null,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      action: input.action,
      summary: input.summary,
      metadata: input.metadata ?? null,
      ipAddress: input.ipAddress ?? null,
    } as ActivityLog);
  }

  async findAll(
    organizationId: string,
    query: PaginationQueryDto & { entityType?: string; entityId?: string },
  ) {
    const { page, limit } = normalizePagination(query, 20);
    const where: WhereOptions<ActivityLog> = { organizationId };

    if (query.entityType) {
      where.entityType = query.entityType;
    }
    if (query.entityId) {
      where.entityId = query.entityId;
    }

    const { rows, count } = await this.activityLogModel.findAndCountAll({
      where,
      include: [
        {
          model: User,
          as: 'actor',
          attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'],
        },
      ],
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
    });

    return buildPaginatedResult(rows, count, page, limit);
  }
}
