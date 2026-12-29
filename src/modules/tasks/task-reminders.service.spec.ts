import { TaskRemindersService } from './task-reminders.service';

describe('TaskRemindersService', () => {
  const makeService = (overrides: Record<string, unknown> = {}) => {
    const taskModel = {
      findOne: jest.fn(),
      findAll: jest.fn().mockResolvedValue([]),
      ...(overrides.taskModel as Record<string, unknown>),
    };
    const assigneeModel = {
      findAll: jest.fn().mockResolvedValue([]),
      ...(overrides.assigneeModel as Record<string, unknown>),
    };
    const reminderModel = {
      findAll: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockImplementation((data) => Promise.resolve({ id: 'rem-1', ...data })),
      ...(overrides.reminderModel as Record<string, unknown>),
    };
    const userModel = {
      findByPk: jest.fn().mockResolvedValue({
        id: 'u-admin',
        firstName: 'Maya',
        lastName: 'Patel',
        email: 'admin@altezza.example.com',
      }),
    };
    const projectsService = {
      verifyProjectAccess: jest.fn().mockResolvedValue(undefined),
    };
    const mailService = {
      sendTaskReminderEmail: jest.fn().mockResolvedValue({ sent: true }),
      ...(overrides.mailService as Record<string, unknown>),
    };
    const notificationsService = {
      create: jest.fn().mockResolvedValue(undefined),
    };
    const configService = {
      get: jest.fn((key: string, def?: string) => {
        if (overrides.config && key in (overrides.config as Record<string, string>)) {
          return (overrides.config as Record<string, string>)[key];
        }
        return def;
      }),
    };

    const service = new TaskRemindersService(
      taskModel as never,
      assigneeModel as never,
      reminderModel as never,
      userModel as never,
      projectsService as never,
      mailService as never,
      notificationsService as never,
      configService as never,
    );

    return { service, mailService, notificationsService, reminderModel };
  };

  it('sends manual reminder email and in-app notification to assignees', async () => {
    const { service, mailService, notificationsService, reminderModel } = makeService({
      config: { FRONTEND_URL: 'https://erp.altezzai.com' },
      taskModel: {
        findOne: jest.fn().mockResolvedValue({
          id: 'task-1',
          organizationId: 'org-1',
          projectId: 'proj-1',
          taskKey: 'ALT-101',
          title: 'Finish API integration',
          dueDate: '2026-12-29',
          priority: 'high',
          project: { id: 'proj-1', name: 'Altezza ERP' },
          primaryAssignee: {
            id: 'emp-1',
            userId: 'user-1',
            firstName: 'Alex',
            lastName: 'Rivera',
            email: 'alex@example.com',
          },
        }),
      },
    });

    const result = await service.sendManualReminder(
      {
        userId: 'u-admin',
        organizationId: 'org-1',
        email: 'admin@altezza.example.com',
        isSuperAdmin: true,
        roles: ['super_admin'],
      } as never,
      'task-1',
      { message: 'Please update before EOD' },
    );

    expect(result.emailsSent).toBe(1);
    expect(result.emailsFailed).toBe(0);
    expect(mailService.sendTaskReminderEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'alex@example.com',
        taskKey: 'ALT-101',
        reminderType: 'manual',
        customMessage: 'Please update before EOD',
        taskUrl: 'https://erp.altezzai.com/tasks/task-1',
      }),
    );
    expect(notificationsService.create).toHaveBeenCalledTimes(1);
    expect(reminderModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: 'task-1',
        reminderType: 'manual',
        emailsSentCount: 1,
      }),
    );
  });

  it('sends automatic due-today reminders and skips tasks already reminded today', async () => {
    const today = new Date().toISOString().slice(0, 10);
    const { service, mailService, reminderModel } = makeService({
      config: { NODE_ENV: 'production', FRONTEND_URL: 'https://erp.altezzai.com' },
      taskModel: {
        findAll: jest.fn().mockResolvedValue([
          {
            id: 'task-due',
            organizationId: 'org-1',
            projectId: 'proj-1',
            taskKey: 'ALT-201',
            title: 'Submit release notes',
            dueDate: today,
            priority: 'high',
            status: { isClosed: false },
            project: { name: 'Altezza ERP' },
            primaryAssignee: {
              id: 'emp-1',
              userId: 'user-1',
              firstName: 'Alex',
              lastName: 'Rivera',
              email: 'alex@example.com',
            },
          },
          {
            id: 'task-already-sent',
            organizationId: 'org-1',
            projectId: 'proj-1',
            taskKey: 'ALT-202',
            title: 'Already reminded task',
            dueDate: today,
            priority: 'medium',
            status: { isClosed: false },
            project: { name: 'Altezza ERP' },
            primaryAssignee: {
              id: 'emp-2',
              userId: 'user-2',
              firstName: 'Sam',
              lastName: 'Lee',
              email: 'sam@example.com',
            },
          },
        ]),
      },
      reminderModel: {
        findAll: jest.fn().mockResolvedValue([{ taskId: 'task-already-sent' }]),
        create: jest.fn().mockResolvedValue({ id: 'rem-auto-1' }),
      },
    });

    const summary = await service.processDueTodayReminders();

    expect(summary).toEqual({ tasksProcessed: 1, emailsSent: 1 });
    expect(mailService.sendTaskReminderEmail).toHaveBeenCalledTimes(1);
    expect(mailService.sendTaskReminderEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'alex@example.com',
        taskKey: 'ALT-201',
        reminderType: 'due_today',
      }),
    );
    expect(reminderModel.create).toHaveBeenCalledTimes(1);
  });
});
