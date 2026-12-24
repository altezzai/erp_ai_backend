import { BadRequestException } from '@nestjs/common';
import { TeamsService } from './teams.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('TeamsService', () => {
  const actor: AuthenticatedUser = {
    userId: 'u1',
    email: 'admin@example.com',
    organizationId: 'org-1',
    roles: ['org_admin'],
    permissions: ['teams:create', 'teams:assign'],
    isSuperAdmin: false,
  };

  it('rejects assigning an inactive employee as team leader', async () => {
    const teamModel = { findOne: jest.fn().mockResolvedValue(null) };
    const teamMemberModel = {};
    const employeeModel = {
      findOne: jest.fn().mockResolvedValue({
        id: 'emp-1',
        organizationId: 'org-1',
        employmentStatus: 'inactive',
      }),
    };
    const departmentModel = {};
    const organizationModel = {};
    const sequelize = { transaction: jest.fn((cb) => cb({})) };
    const activityLogsService = { log: jest.fn() };

    const service = new TeamsService(
      teamModel as never,
      teamMemberModel as never,
      employeeModel as never,
      departmentModel as never,
      organizationModel as never,
      sequelize as never,
      activityLogsService as never,
    );

    await expect(
      service.create(actor, {
        name: 'Payments Squad',
        code: 'PAY',
        leaderEmployeeId: 'emp-1',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
