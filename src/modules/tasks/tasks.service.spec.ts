import { BadRequestException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('TasksService', () => {
  const actor: AuthenticatedUser = {
    userId: 'user-1',
    email: 'lead@example.com',
    organizationId: 'org-1',
    roles: ['project_lead'],
    permissions: ['task.create', 'task.update', 'task.assign'],
    isSuperAdmin: false,
  };

  const makeService = (overrides: Record<string, unknown> = {}) => {
    const stub = () => ({
      findOne: jest.fn(),
      findAll: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      bulkCreate: jest.fn(),
      destroy: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    });

    const sequelize = {
      getDialect: () => 'sqlite',
      transaction: jest.fn((cb) => cb({ LOCK: { UPDATE: 'UPDATE' } })),
    };

    return new TasksService(
      (overrides.taskModel ?? stub()) as never,
      (overrides.projectModel ?? stub()) as never,
      (overrides.taskTypeModel ?? stub()) as never,
      (overrides.taskStatusModel ?? stub()) as never,
      (overrides.taskAssigneeModel ?? stub()) as never,
      stub() as never,
      stub() as never,
      stub() as never,
      stub() as never,
      stub() as never,
      stub() as never,
      (overrides.employeeModel ?? stub()) as never,
      sequelize as never,
      (overrides.projectsService ?? { verifyProjectAccess: jest.fn().mockResolvedValue({ id: 'p1' }) }) as never,
      { record: jest.fn() } as never,
      { create: jest.fn() } as never,
    );
  };

  it('prevents circular parent-subtask relationships', async () => {
    const taskModel = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({ id: 'task-B', projectId: 'p1', parentTaskId: 'task-A' })
        .mockResolvedValueOnce({ id: 'task-A', projectId: 'p1', parentTaskId: null }),
    };
    const service = makeService({ taskModel });

    await expect(
      service.validateParentTask('org-1', 'p1', 'task-B', 'task-A'),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents cross-project parent-subtask relationships', async () => {
    const taskModel = {
      findOne: jest.fn().mockResolvedValue({ id: 'task-parent', projectId: 'other-project', parentTaskId: null }),
    };
    const service = makeService({ taskModel });

    await expect(
      service.validateParentTask('org-1', 'p1', 'task-parent'),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects linking a task to itself', async () => {
    const service = makeService();
    await expect(
      service.addDependency(actor, 'task-1', { targetTaskId: 'task-1', linkType: 'blocks' }),
    ).rejects.toThrow(BadRequestException);
  });
});
