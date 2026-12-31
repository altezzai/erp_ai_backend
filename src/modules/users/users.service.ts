import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { User } from './models/user.model';
import { Role } from '../roles/models/role.model';
import { UserRole } from '../roles/models/user-role.model';
import { Permission } from '../permissions/models/permission.model';
import { Organization } from '../organizations/models/organization.model';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User)
    private readonly userModel: typeof User,
    @InjectModel(Role)
    private readonly roleModel: typeof Role,
    @InjectModel(UserRole)
    private readonly userRoleModel: typeof UserRole,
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

  async updateRoles(actor: AuthenticatedUser, targetUserId: string, roleIds: string[]) {
    const hasAccess =
      actor.isSuperAdmin ||
      actor.permissions.includes('roles:assign') ||
      actor.permissions.includes('users:edit');
    if (!hasAccess) {
      throw new ForbiddenException('Insufficient permissions. Required: roles:assign or users:edit');
    }

    const uniqueRoleIds = Array.from(new Set(roleIds));
    if (uniqueRoleIds.length === 0) {
      throw new BadRequestException('At least one role must be assigned');
    }

    const user = await this.userModel.findOne({
      where: { id: targetUserId, organizationId: actor.organizationId },
      include: [{ model: Role, attributes: ['id', 'name', 'slug', 'isSuperAdmin'] }],
    });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const roles = await this.roleModel.findAll({
      where: { id: { [Op.in]: uniqueRoleIds }, organizationId: actor.organizationId },
    });
    if (roles.length !== uniqueRoleIds.length) {
      throw new BadRequestException('One or more roles were not found in this organization');
    }

    const currentlySuperAdmin = (user.roles ?? []).some((r) => r.isSuperAdmin);
    const nextIncludesSuperAdmin = roles.some((r) => r.isSuperAdmin);

    if (targetUserId === actor.userId && currentlySuperAdmin && !nextIncludesSuperAdmin) {
      throw new BadRequestException('You cannot remove your own Super Admin role');
    }

    if (!actor.isSuperAdmin && (currentlySuperAdmin || nextIncludesSuperAdmin)) {
      throw new ForbiddenException('Only a Super Admin can assign or modify Super Admin roles');
    }

    const sequelize = this.userModel.sequelize!;
    await sequelize.transaction(async (transaction) => {
      await this.userRoleModel.destroy({
        where: { organizationId: actor.organizationId, userId: user.id },
        transaction,
      });
      await this.userRoleModel.bulkCreate(
        roles.map(
          (role) =>
            ({
              organizationId: actor.organizationId,
              userId: user.id,
              roleId: role.id,
              createdBy: actor.userId,
            }) as UserRole,
        ),
        { transaction },
      );
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'user',
      entityId: user.id,
      action: 'roles_updated',
      summary: `Updated roles for ${user.email} to [${roles.map((r) => r.name).join(', ')}]`,
    });

    const updated = await this.userModel.findOne({
      where: { id: user.id, organizationId: actor.organizationId },
      attributes: { exclude: ['passwordHash'] },
      include: [{ model: Role, attributes: ['id', 'name', 'slug', 'isSuperAdmin'] }],
    });

    return updated;
  }
}
