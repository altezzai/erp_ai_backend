import { ForbiddenException } from '@nestjs/common';
import { RolesService } from './roles.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('RolesService', () => {
  const actor: AuthenticatedUser = {
    userId: 'user-1',
    email: 'orgadmin@example.com',
    organizationId: 'org-1',
    roles: ['org_admin'],
    permissions: ['roles:delete', 'roles:edit', 'roles:assign'],
    isSuperAdmin: false,
  };

  const makeService = (overrides: Record<string, unknown> = {}) => {
    const roleModel = {
      findOne: jest.fn(),
      findAll: jest.fn(),
      create: jest.fn(),
      ...(overrides.roleModel as Record<string, unknown>),
    };
    const userRoleModel = {
      count: jest.fn().mockResolvedValue(0),
      findOrCreate: jest.fn(),
      destroy: jest.fn(),
      ...(overrides.userRoleModel as Record<string, unknown>),
    };
    const permissionModel = { findAll: jest.fn().mockResolvedValue([]) };
    const rolePermissionModel = { destroy: jest.fn(), bulkCreate: jest.fn() };
    const userModel = { findOne: jest.fn() };
    const sequelize = { transaction: jest.fn((cb) => cb({})) };
    const activityLogsService = { log: jest.fn() };

    return new RolesService(
      roleModel as never,
      userRoleModel as never,
      permissionModel as never,
      rolePermissionModel as never,
      userModel as never,
      sequelize as never,
      activityLogsService as never,
    );
  };

  it('prevents modifying Super Admin role', async () => {
    const service = makeService({
      roleModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'r1', isSuperAdmin: true, isSystem: true }),
      },
    });
    await expect(service.update(actor, 'r1', { name: 'Hacked' })).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('prevents deleting Super Admin or system roles', async () => {
    const service = makeService({
      roleModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'r1', isSuperAdmin: false, isSystem: true }),
      },
    });
    await expect(service.remove(actor, 'r1')).rejects.toThrow(ForbiddenException);
  });

  it('prevents non-SuperAdmin from assigning Super Admin role (privilege escalation)', async () => {
    const service = makeService({
      roleModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'r1', isSuperAdmin: true }),
      },
    });
    await expect(service.assignUserToRole(actor, 'r1', 'user-2')).rejects.toThrow(
      ForbiddenException,
    );
  });
});
