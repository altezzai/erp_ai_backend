import { BadRequestException, ConflictException } from '@nestjs/common';
import { WorklogsService } from './worklogs.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('WorklogsService', () => {
  const actor: AuthenticatedUser = {
    userId: 'u1',
    email: 'dev@example.com',
    organizationId: 'org-1',
    roles: ['employee'],
    permissions: ['task.update'],
    isSuperAdmin: false,
  };

  it('prevents negative or zero duration worklog entries', async () => {
    const service = new WorklogsService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await expect(
      service.create(actor, 'task-1', { durationMinutes: -15 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents starting a conflicting active timer for the same employee', async () => {
    const employeeModel = { findOne: jest.fn().mockResolvedValue({ id: 'emp-1' }) };
    const timerModel = { findOne: jest.fn().mockResolvedValue({ id: 'timer-1' }) };

    const service = new WorklogsService(
      {} as never,
      timerModel as never,
      {} as never,
      employeeModel as never,
      {} as never,
      {} as never,
    );

    await expect(service.startTimer(actor, 'task-2')).rejects.toThrow(ConflictException);
  });
});
