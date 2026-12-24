import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('ProjectsService', () => {
  const actor: AuthenticatedUser = {
    userId: 'user-1',
    email: 'pm@example.com',
    organizationId: 'org-1',
    roles: ['project_manager'],
    permissions: ['project.create', 'project.view', 'project.delete'],
    isSuperAdmin: false,
  };

  const makeService = (overrides: Record<string, unknown> = {}) => {
    const projectModel = {
      findOne: jest.fn(),
      create: jest.fn(),
      ...(overrides.projectModel as Record<string, unknown>),
    };
    const memberModel = {
      findOne: jest.fn(),
      bulkCreate: jest.fn(),
      ...(overrides.memberModel as Record<string, unknown>),
    };
    const employeeModel = {
      findOne: jest.fn(),
      ...(overrides.employeeModel as Record<string, unknown>),
    };
    const taskModel = {
      count: jest.fn().mockResolvedValue(0),
      ...(overrides.taskModel as Record<string, unknown>),
    };
    const sequelize = { transaction: jest.fn((cb) => cb({})) };
    const projectActivityService = { log: jest.fn() };
    const uploadsService = { saveFile: jest.fn() };

    return new ProjectsService(
      projectModel as never,
      memberModel as never,
      employeeModel as never,
      taskModel as never,
      sequelize as never,
      projectActivityService as never,
      uploadsService as never,
    );
  };

  it('prevents duplicate project keys within the same organization', async () => {
    const service = makeService({
      projectModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'p1', projectKey: 'ALT' }),
      },
    });
    await expect(
      service.create(actor, { name: 'Another Project', projectKey: 'alt' }),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks non-member from accessing a private project', async () => {
    const service = makeService({
      projectModel: {
        findOne: jest.fn().mockResolvedValue({
          id: 'p1',
          organizationId: 'org-1',
          visibility: 'private',
          projectManagerId: 'other-emp',
          projectLeadId: null,
        }),
      },
      employeeModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'emp-1' }),
      },
      memberModel: {
        findOne: jest.fn().mockResolvedValue(null),
      },
    });
    await expect(service.verifyProjectAccess(actor, 'p1')).rejects.toThrow(ForbiddenException);
  });

  it('blocks deleting a project while it still has active tasks', async () => {
    const service = makeService({
      projectModel: {
        findOne: jest.fn().mockResolvedValue({
          id: 'p1',
          name: 'Core',
          organizationId: 'org-1',
          visibility: 'organization',
          destroy: jest.fn(),
        }),
      },
      taskModel: { count: jest.fn().mockResolvedValue(4) },
    });
    await expect(service.remove(actor, 'p1')).rejects.toThrow(BadRequestException);
  });
});
