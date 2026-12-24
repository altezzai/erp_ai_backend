import { BadRequestException, ConflictException } from '@nestjs/common';
import { SprintsService } from './sprints.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('SprintsService', () => {
  const actor: AuthenticatedUser = {
    userId: 'u1',
    email: 'pm@example.com',
    organizationId: 'org-1',
    roles: ['project_manager'],
    permissions: ['project.update', 'project.view'],
    isSuperAdmin: false,
  };

  const makeService = (overrides: Record<string, unknown> = {}) => {
    const sprintModel = {
      findOne: jest.fn(),
      create: jest.fn(),
      findAll: jest.fn().mockResolvedValue([]),
      ...(overrides.sprintModel as Record<string, unknown>),
    };
    const sprintTaskModel = { destroy: jest.fn(), findOrCreate: jest.fn() };
    const taskModel = { findOne: jest.fn() };
    const sequelize = { transaction: jest.fn((cb) => cb({})) };
    const boardsService = {
      verifyBoardAccess: jest.fn().mockResolvedValue({
        id: 'board-1',
        projectId: 'proj-1',
        allowMultipleActiveSprints: false,
      }),
    };
    const projectActivityService = { log: jest.fn() };
    const realtimeGateway = { emitToBoard: jest.fn() };

    return new SprintsService(
      sprintModel as never,
      sprintTaskModel as never,
      taskModel as never,
      sequelize as never,
      boardsService as never,
      projectActivityService as never,
      realtimeGateway as never,
    );
  };

  it('rejects creating a sprint when startDate is not before endDate', async () => {
    const service = makeService();
    await expect(
      service.create(actor, {
        boardId: 'board-1',
        name: 'Bad Dates Sprint',
        startDate: '2026-04-15',
        endDate: '2026-04-10',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces single active sprint per Scrum board', async () => {
    const sprintModel = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'sp-2',
          boardId: 'board-1',
          projectId: 'proj-1',
          status: 'future',
          sprintTasks: [],
        })
        .mockResolvedValueOnce({ id: 'sp-1', name: 'Sprint 1', status: 'active' }),
    };
    const service = makeService({ sprintModel });

    await expect(service.start(actor, 'sp-2')).rejects.toThrow(ConflictException);
  });
});
