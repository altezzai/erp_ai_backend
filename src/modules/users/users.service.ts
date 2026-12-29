import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { User } from './models/user.model';
import { Role } from '../roles/models/role.model';
import { Permission } from '../permissions/models/permission.model';
import { Organization } from '../organizations/models/organization.model';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    return this.userModel.findOne({
      where: { email: email.toLowerCase().trim() },
      include: [
        { model: Organization },
        {
          model: Role,
          include: [{ model: Permission }],
        },
      ],
    });
  }

  async findByIdWithAccess(userId: string): Promise<User | null> {
    return this.userModel.findByPk(userId, {
      include: [
        { model: Organization },
        {
          model: Role,
          include: [{ model: Permission }],
        },
      ],
    });
  }

  async findAll(organizationId: string, query: PaginationQueryDto & { status?: string }) {
    const { page, limit } = normalizePagination(query, 10);
    const where: Record<string, unknown> = { organizationId };

    if (query.status) {
      where.status = query.status;
    }
    if (query.search) {
      where[Op.or as unknown as string] = [
        { firstName: { [Op.like]: `%${query.search}%` } },
        { lastName: { [Op.like]: `%${query.search}%` } },
        { email: { [Op.like]: `%${query.search}%` } },
      ];
    }

    const { rows, count } = await this.userModel.findAndCountAll({
      where,
      attributes: { exclude: ['passwordHash'] },
      include: [{ model: Role, attributes: ['id', 'name', 'slug', 'isSuperAdmin'] }],
      order: [['createdAt', 'DESC']],
      limit,
      offset: (page - 1) * limit,
      distinct: true,
    });

    return buildPaginatedResult(rows, count, page, limit);
  }

  async updateProfile(userId: string, organizationId: string, dto: UpdateProfileDto) {
    const user = await this.userModel.findOne({ where: { id: userId, organizationId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    await user.update({
      firstName: dto.firstName ?? user.firstName,
      lastName: dto.lastName ?? user.lastName,
      phone: dto.phone !== undefined ? dto.phone : user.phone,
      avatarUrl: dto.avatarUrl !== undefined ? dto.avatarUrl : user.avatarUrl,
      updatedBy: userId,
    });

    await this.activityLogsService.log({
      organizationId,
      actorUserId: userId,
      entityType: 'user',
      entityId: user.id,
      action: 'profile_updated',
      summary: `${user.firstName} ${user.lastName} updated their profile`,
    });

    const sanitized = user.toJSON() as unknown as Record<string, unknown>;
    delete sanitized.passwordHash;
    return sanitized;
  }

  async updateStatus(
    organizationId: string,
    targetUserId: string,
    status: 'active' | 'inactive',
    actorUserId: string,
  ) {
    if (targetUserId === actorUserId && status === 'inactive') {
      throw new BadRequestException('You cannot deactivate your own account');
    }

    const user = await this.userModel.findOne({
      where: { id: targetUserId, organizationId },
      include: [{ model: Role }],
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    if (status === 'inactive' && user.roles?.some((r) => r.isSuperAdmin)) {
      throw new BadRequestException('Super Admin account cannot be deactivated');
    }

    await user.update({ status, updatedBy: actorUserId });
    await this.activityLogsService.log({
      organizationId,
      actorUserId,
      entityType: 'user',
      entityId: user.id,
      action: status === 'active' ? 'activated' : 'deactivated',
      summary: `User ${user.email} was ${status === 'active' ? 'activated' : 'deactivated'}`,
    });

    const sanitized = user.toJSON() as unknown as Record<string, unknown>;
    delete sanitized.passwordHash;
    return sanitized;
  }
}
