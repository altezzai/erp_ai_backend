import { BadRequestException } from '@nestjs/common';
import { DepartmentsService } from './departments.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('DepartmentsService', () => {
  const actor: AuthenticatedUser = {
    userId: 'u1',
    email: 'admin@example.com',
    organizationId: 'org-1',
    roles: ['org_admin'],
    permissions: ['departments:delete'],
    isSuperAdmin: false,
  };

  it('blocks deleting a department when employees still belong to it', async () => {
    const departmentModel = {
      findOne: jest.fn().mockResolvedValue({ id: 'd1', name: 'Engineering', destroy: jest.fn() }),
      count: jest.fn().mockResolvedValue(0),
    };
    const employeeModel = { count: jest.fn().mockResolvedValue(3) };
    const teamModel = { count: jest.fn().mockResolvedValue(0) };
    const activityLogsService = { log: jest.fn() };

    const service = new DepartmentsService(
      departmentModel as never,
      employeeModel as never,
      teamModel as never,
      activityLogsService as never,
    );

    await expect(service.remove(actor, 'd1')).rejects.toThrow(BadRequestException);
    expect(employeeModel.count).toHaveBeenCalledWith({
      where: { organizationId: 'org-1', departmentId: 'd1' },
    });
  });
});
