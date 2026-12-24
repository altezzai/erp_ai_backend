import { BadRequestException } from '@nestjs/common';
import { WorkflowsService } from './workflows.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('WorkflowsService', () => {
  const actor: AuthenticatedUser = {
    userId: 'u1',
    email: 'dev@example.com',
    organizationId: 'org-1',
    roles: ['employee'],
    permissions: ['task.change_status'],
    isSuperAdmin: false,
  };

  it('rejects status transitions not permitted by an assigned workflow', async () => {
    const assignmentModel = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          workflowId: 'wf-1',
          workflow: { name: 'Strict Agile Workflow', status: 'active' },
        }),
    };
    const transitionModel = { findOne: jest.fn().mockResolvedValue(null) };

    const service = new WorkflowsService(
      {} as never,
      transitionModel as never,
      assignmentModel as never,
      {} as never,
      {} as never,
      { record: jest.fn() } as never,
    );

    await expect(
      service.validateTransition(
        actor,
        { id: 't1', projectId: 'p1', taskTypeId: 'tt1', statusId: 'todo' } as never,
        'completed',
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects transition when workflow requires a comment and none is provided', async () => {
    const assignmentModel = {
      findOne: jest.fn().mockResolvedValue({
        workflowId: 'wf-1',
        workflow: { name: 'Review Workflow', status: 'active' },
      }),
    };
    const transitionModel = {
      findOne: jest.fn().mockResolvedValue({
        name: 'Reject Review',
        allowedRoleSlugs: [],
        requiredPermission: null,
        requireComment: true,
      }),
    };

    const service = new WorkflowsService(
      {} as never,
      transitionModel as never,
      assignmentModel as never,
      {} as never,
      {} as never,
      { record: jest.fn() } as never,
    );

    await expect(
      service.validateTransition(
        actor,
        { id: 't1', projectId: 'p1', taskTypeId: 'tt1', statusId: 'review' } as never,
        'in_progress',
        '',
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
