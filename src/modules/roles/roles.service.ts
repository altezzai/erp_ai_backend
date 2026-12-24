import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { Op } from 'sequelize';
import { Role } from './models/role.model';
import { UserRole } from './models/user-role.model';
import { Permission } from '../permissions/models/permission.model';
import { RolePermission } from '../permissions/models/role-permission.model';
import { User } from '../users/models/user.model';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

@Injectable()
export class RolesService {
  constructor(
    @InjectModel(Role) private readonly roleModel: typeof Role,
    @InjectModel(UserRole) private readonly userRoleModel: typeof UserRole,
    @InjectModel(Permission) private readonly permissionModel: typeof Permission,
    @InjectModel(RolePermission) private readonly rolePermissionModel: typeof RolePermission,
    @InjectModel(User) private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  private toSlug(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '');
  }

  async findAll(organizationId: string, search?: string) {
    const where: Record<string, unknown> = { organizationId };
    if (search) {
      where[Op.or as unknown as string] = [
        { name: { [Op.like]: `%${search}%` } },
        { description: { [Op.like]: `%${search}%` } },
      ];
    }

    const roles = await this.roleModel.findAll({
      where,
      include: [
        { model: Permission, attributes: ['id', 'key', 'module', 'action'] },
        { model: User, attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] },
      ],
      order: [
        ['isSuperAdmin', 'DESC'],
        ['isSystem', 'DESC'],
        ['name', 'ASC'],
      ],
    });

    return roles.map((role) => {
      const json = role.toJSON() as unknown as Record<string, unknown>;
      return {
        ...json,
        memberCount: role.users?.length ?? 0,
        permissionCount: role.permissions?.length ?? 0,
      };
    });
  }

  async findOne(organizationId: string, id: string) {
    const role = await this.roleModel.findOne({
      where: { id, organizationId },
      include: [
        { model: Permission, attributes: ['id', 'key', 'module', 'action', 'description'] },
        { model: User, attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl', 'status'] },
      ],
    });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    return role;
  }

  async create(actor: AuthenticatedUser, dto: CreateRoleDto) {
    const slug = this.toSlug(dto.name);
    if (slug === 'super_admin') {
      throw new ForbiddenException('Cannot create a duplicate Super Admin role');
    }

    const existing = await this.roleModel.findOne({
      where: { organizationId: actor.organizationId, slug },
    });
    if (existing) {
      throw new ConflictException(`Role "${dto.name}" already exists`);
    }

    const created = await this.sequelize.transaction(async (transaction) => {
      const role = await this.roleModel.create(
        {
          organizationId: actor.organizationId,
          name: dto.name.trim(),
          slug,
          description: dto.description ?? null,
          isSystem: false,
          isSuperAdmin: false,
          status: 'active',
          createdBy: actor.userId,
          updatedBy: actor.userId,
        } as Role,
        { transaction },
      );

      if (dto.permissionIds && dto.permissionIds.length > 0) {
        const validPerms = await this.permissionModel.findAll({
          where: { id: dto.permissionIds },
          transaction,
        });
        await this.rolePermissionModel.bulkCreate(
          validPerms.map((p) => ({ roleId: role.id, permissionId: p.id }) as RolePermission),
          { transaction },
        );
      }

      return role;
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'role',
      entityId: created.id,
      action: 'created',
      summary: `Created role "${created.name}"`,
    });

    return this.findOne(actor.organizationId, created.id);
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateRoleDto) {
    const role = await this.roleModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    if (role.isSuperAdmin) {
      throw new ForbiddenException('Super Admin role cannot be modified');
    }
    if (role.isSystem && dto.status === 'inactive') {
      throw new BadRequestException('System roles cannot be deactivated');
    }

    await role.update({
      name: dto.name ? dto.name.trim() : role.name,
      description: dto.description !== undefined ? dto.description : role.description,
      status: dto.status ?? role.status,
      updatedBy: actor.userId,
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'role',
      entityId: role.id,
      action: 'updated',
      summary: `Updated role "${role.name}"`,
    });

    return this.findOne(actor.organizationId, role.id);
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const role = await this.roleModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    if (role.isSuperAdmin || role.isSystem) {
      throw new ForbiddenException('System and Super Admin roles cannot be deleted');
    }

    const memberCount = await this.userRoleModel.count({
      where: { roleId: role.id, organizationId: actor.organizationId },
    });
    if (memberCount > 0) {
      throw new BadRequestException(
        `Cannot delete role "${role.name}" while ${memberCount} user(s) are assigned to it`,
      );
    }

    await role.destroy();

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'role',
      entityId: role.id,
      action: 'deleted',
      summary: `Deleted role "${role.name}"`,
    });

    return { deleted: true };
  }

  async getPermissions(organizationId: string, roleId: string) {
    const role = await this.findOne(organizationId, roleId);
    return role.permissions;
  }

  async updatePermissions(actor: AuthenticatedUser, roleId: string, permissionIds: string[]) {
    const role = await this.roleModel.findOne({
      where: { id: roleId, organizationId: actor.organizationId },
    });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    if (role.isSuperAdmin) {
      throw new ForbiddenException('Super Admin permissions cannot be altered');
    }

    await this.sequelize.transaction(async (transaction) => {
      await this.rolePermissionModel.destroy({ where: { roleId: role.id }, transaction });
      if (permissionIds.length > 0) {
        const validPerms = await this.permissionModel.findAll({
          where: { id: permissionIds },
          transaction,
        });
        await this.rolePermissionModel.bulkCreate(
          validPerms.map((p) => ({ roleId: role.id, permissionId: p.id }) as RolePermission),
          { transaction },
        );
      }
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'role',
      entityId: role.id,
      action: 'permissions_updated',
      summary: `Updated permissions for role "${role.name}" (${permissionIds.length} permissions)`,
    });

    return this.findOne(actor.organizationId, role.id);
  }

  async assignUserToRole(actor: AuthenticatedUser, roleId: string, userId: string) {
    const role = await this.roleModel.findOne({
      where: { id: roleId, organizationId: actor.organizationId },
    });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    if (role.isSuperAdmin && !actor.isSuperAdmin) {
      throw new ForbiddenException('Only a Super Admin can assign the Super Admin role');
    }

    const user = await this.userModel.findOne({
      where: { id: userId, organizationId: actor.organizationId },
    });
    if (!user) {
      throw new NotFoundException('User not found in this organization');
    }

    await this.userRoleModel.findOrCreate({
      where: {
        organizationId: actor.organizationId,
        userId: user.id,
        roleId: role.id,
      },
      defaults: {
        organizationId: actor.organizationId,
        userId: user.id,
        roleId: role.id,
        createdBy: actor.userId,
      } as UserRole,
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'role',
      entityId: role.id,
      action: 'member_assigned',
      summary: `Assigned role "${role.name}" to ${user.email}`,
    });

    return this.findOne(actor.organizationId, role.id);
  }

  async removeUserFromRole(actor: AuthenticatedUser, roleId: string, userId: string) {
    const role = await this.roleModel.findOne({
      where: { id: roleId, organizationId: actor.organizationId },
    });
    if (!role) {
      throw new NotFoundException('Role not found');
    }
    if (role.isSuperAdmin) {
      const superAdminCount = await this.userRoleModel.count({
        where: { roleId: role.id, organizationId: actor.organizationId },
      });
      if (superAdminCount <= 1) {
        throw new ForbiddenException('Cannot remove the last Super Admin from the organization');
      }
      if (!actor.isSuperAdmin) {
        throw new ForbiddenException('Only a Super Admin can remove Super Admin assignments');
      }
    }

    await this.userRoleModel.destroy({
      where: { organizationId: actor.organizationId, roleId: role.id, userId },
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'role',
      entityId: role.id,
      action: 'member_removed',
      summary: `Removed user ${userId} from role "${role.name}"`,
    });

    return { removed: true };
  }
}
