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
      findAll: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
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
    const teamModel = {
      findOne: jest.fn().mockResolvedValue(null),
      ...(overrides.teamModel as Record<string, unknown>),
    };
    const teamMemberModel = {
      findAll: jest.fn().mockResolvedValue([]),
      ...(overrides.teamMemberModel as Record<string, unknown>),
    };
    const sequelize = { transaction: jest.fn((cb) => cb({})) };
    const projectActivityService = { log: jest.fn() };
    const uploadsService = { saveFile: jest.fn() };

    return new ProjectsService(
      projectModel as never,
      memberModel as never,
      employeeModel as never,
      taskModel as never,
      teamModel as never,
      teamMemberModel as never,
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

  it('adds team members and team leader to project_members on create without duplicates', async () => {
    const bulkCreate = jest.fn().mockResolvedValue([]);
    const findOneProject = jest
      .fn()
      .mockResolvedValueOnce(null) // duplicate key check
      .mockResolvedValueOnce({ id: 'p-new', organizationId: 'org-1', visibility: 'organization' }) // verifyProjectAccess in findOne
      .mockResolvedValueOnce({ id: 'p-new', name: 'Team Project' }); // findOne return

    const service = makeService({
      projectModel: {
        findOne: findOneProject,
        create: jest.fn().mockResolvedValue({ id: 'p-new', name: 'Team Project', projectKey: 'TP' }),
      },
      employeeModel: {
        findOne: jest
          .fn()
          .mockResolvedValueOnce({ id: 'emp-mgr', employmentStatus: 'active' }) // manager check
          .mockResolvedValueOnce(null), // creatorEmp check
      },
      teamModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'team-1', leaderEmployeeId: 'emp-lead' }),
      },
      teamMemberModel: {
        findAll: jest.fn().mockResolvedValue([
          { employeeId: 'emp-mgr' }, // already manager -> should not duplicate
          { employeeId: 'emp-dev' },
        ]),
      },
      memberModel: { bulkCreate },
    });

    await service.create(actor, {
      name: 'Team Project',
      projectKey: 'TP',
      projectManagerId: 'emp-mgr',
      teamId: 'team-1',
    });

    expect(bulkCreate).toHaveBeenCalledTimes(1);
    const createdRows = bulkCreate.mock.calls[0][0];
    expect(createdRows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ employeeId: 'emp-mgr', projectRole: 'project_manager' }),
        expect.objectContaining({ employeeId: 'emp-lead', projectRole: 'contributor' }),
        expect.objectContaining({ employeeId: 'emp-dev', projectRole: 'contributor' }),
      ]),
    );
    expect(createdRows).toHaveLength(3);
  });

  it('syncs projectManagerId, projectLeadId, and teamId changes into project_members on update', async () => {
    const existingMemberUpdate = jest.fn().mockResolvedValue(undefined);
    const memberCreate = jest.fn().mockResolvedValue(undefined);
    const memberBulkCreate = jest.fn().mockResolvedValue([]);
    const projectUpdate = jest.fn().mockResolvedValue(undefined);

    const projectRecord = {
      id: 'p1',
      name: 'Core',
      organizationId: 'org-1',
      visibility: 'organization',
      projectManagerId: 'emp-old-mgr',
      projectLeadId: null,
      teamId: null,
      update: projectUpdate,
    };

    const service = makeService({
      projectModel: {
        findOne: jest.fn().mockResolvedValue(projectRecord),
      },
      memberModel: {
        findOne: jest
          .fn()
          .mockResolvedValueOnce({ employeeId: 'emp-new-mgr', projectRole: 'contributor', update: existingMemberUpdate })
          .mockResolvedValueOnce(null), // new lead not yet a member
        findAll: jest.fn().mockResolvedValue([{ employeeId: 'emp-new-mgr' }]),
        create: memberCreate,
        bulkCreate: memberBulkCreate,
      },
      teamModel: {
        findOne: jest.fn().mockResolvedValue({ id: 'team-2', leaderEmployeeId: 'emp-team-lead' }),
      },
      teamMemberModel: {
        findAll: jest.fn().mockResolvedValue([
          { employeeId: 'emp-new-mgr' }, // already member -> skipped
          { employeeId: 'emp-member-2' },
        ]),
      },
    });

    await service.update(actor, 'p1', {
      projectManagerId: 'emp-new-mgr',
      projectLeadId: 'emp-new-lead',
      teamId: 'team-2',
    });

    expect(existingMemberUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ projectRole: 'project_manager' }),
      expect.anything(),
    );
    expect(memberCreate).toHaveBeenCalledWith(
      expect.objectContaining({ employeeId: 'emp-new-lead', projectRole: 'project_lead' }),
      expect.anything(),
    );
    expect(memberBulkCreate).toHaveBeenCalledTimes(1);
    const addedTeamMembers = memberBulkCreate.mock.calls[0][0];
    expect(addedTeamMembers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ employeeId: 'emp-team-lead', projectRole: 'contributor' }),
        expect.objectContaining({ employeeId: 'emp-member-2', projectRole: 'contributor' }),
      ]),
    );
    expect(addedTeamMembers).toHaveLength(2);
  });
});
