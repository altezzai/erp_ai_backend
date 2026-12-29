import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { Employee } from '../employees/models/employee.model';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Project } from '../projects/models/project.model';
import { ProjectsService } from '../projects/projects.service';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { User } from '../users/models/user.model';
import { SendTaskReminderDto } from './dto/task-reminder.dto';
import { TaskReminder, TaskReminderType } from './models/task-reminder.model';
import { Task } from './models/task.model';

interface RecipientInfo {
  employeeId: string;
  userId: string | null;
  name: string;
  email: string;
}

@Injectable()
export class TaskRemindersService {
  private readonly logger = new Logger(TaskRemindersService.name);

  constructor(
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskAssignee) private readonly assigneeModel: typeof TaskAssignee,
    @InjectModel(TaskReminder) private readonly reminderModel: typeof TaskReminder,
    @InjectModel(User) private readonly userModel: typeof User,
    private readonly projectsService: ProjectsService,
    private readonly mailService: MailService,
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService,
  ) {}

  private getTodayDateString(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private getFrontendBaseUrl(): string {
    const raw = this.configService.get<string>('FRONTEND_URL') ?? '';
    const primary = raw
      .split(',')
      .map((u) => u.trim())
      .find((u) => u.length > 0);
    return primary ? primary.replace(/\/+$/, '') : '';
  }

  private async resolveTaskRecipients(
    task: Task,
    filterEmployeeIds?: string[],
  ): Promise<RecipientInfo[]> {
    const assigneeRows = await this.assigneeModel.findAll({
      where: { organizationId: task.organizationId, taskId: task.id },
      include: [
        {
          model: Employee,
          attributes: ['id', 'userId', 'firstName', 'lastName', 'email'],
        },
      ],
    });

    const map = new Map<string, RecipientInfo>();
    const addEmployee = (emp?: Employee | null) => {
      if (!emp || !emp.email) return;
      if (filterEmployeeIds?.length && !filterEmployeeIds.includes(emp.id)) return;
      if (!map.has(emp.id)) {
        map.set(emp.id, {
          employeeId: emp.id,
          userId: emp.userId ?? null,
          name: `${emp.firstName ?? ''} ${emp.lastName ?? ''}`.trim() || emp.email,
          email: emp.email.trim(),
        });
      }
    };

    for (const row of assigneeRows) {
      addEmployee(row.employee);
    }
    addEmployee(task.primaryAssignee);

    return Array.from(map.values());
  }

  private async sendRemindersForTask(params: {
    task: Task;
    recipients: RecipientInfo[];
    reminderType: TaskReminderType;
    reminderDate: string;
    sentByUserId: string | null;
    senderName?: string;
    customMessage?: string | null;
  }) {
    const { task, recipients, reminderType, reminderDate, sentByUserId, senderName, customMessage } =
      params;

    const baseUrl = this.getFrontendBaseUrl();
    const taskUrl = `${baseUrl}/tasks/${task.id}`;

    let emailsSent = 0;
    let emailsFailed = 0;
    const recipientResults: Array<{
      employeeId: string;
      name: string;
      email: string;
      emailSent: boolean;
      error?: string;
    }> = [];

    for (const recipient of recipients) {
      const mailRes = await this.mailService.sendTaskReminderEmail({
        to: recipient.email,
        assigneeName: recipient.name,
        taskKey: task.taskKey,
        taskTitle: task.title,
        projectName: task.project?.name,
        dueDate: task.dueDate,
        priority: task.priority,
        taskUrl,
        reminderType,
        senderName,
        customMessage,
      });

      if (mailRes.sent) {
        emailsSent += 1;
      } else {
        emailsFailed += 1;
      }

      recipientResults.push({
        employeeId: recipient.employeeId,
        name: recipient.name,
        email: recipient.email,
        emailSent: mailRes.sent,
        ...(mailRes.error ? { error: mailRes.error } : {}),
      });

      if (recipient.userId) {
        try {
          await this.notificationsService.create({
            organizationId: task.organizationId,
            userId: recipient.userId,
            title:
              reminderType === 'due_today'
                ? `Task due today: ${task.taskKey}`
                : `Task reminder: ${task.taskKey}`,
            message:
              customMessage?.trim() ||
              (reminderType === 'due_today'
                ? `"${task.title}" is due today (${task.dueDate}).`
                : `${senderName || 'Your lead'} reminded you about "${task.title}".`),
            type: reminderType === 'due_today' ? 'warning' : 'info',
            link: `/tasks/${task.id}`,
          });
        } catch (err) {
          this.logger.warn(
            `Failed to create in-app notification for user ${recipient.userId}: ${(err as Error).message}`,
          );
        }
      }
    }

    const reminder = await this.reminderModel.create({
      organizationId: task.organizationId,
      taskId: task.id,
      reminderType,
      reminderDate,
      sentByUserId,
      message: customMessage?.trim() || null,
      recipientEmails: recipients.map((r) => r.email),
      recipientCount: recipients.length,
      emailsSentCount: emailsSent,
      emailsFailedCount: emailsFailed,
    } as TaskReminder);

    return {
      reminder,
      emailsSent,
      emailsFailed,
      recipients: recipientResults,
    };
  }

  async sendManualReminder(actor: AuthenticatedUser, taskId: string, dto: SendTaskReminderDto) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
      include: [
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: TaskStatus, attributes: ['id', 'name', 'isClosed'] },
        {
          model: Employee,
          as: 'primaryAssignee',
          attributes: ['id', 'userId', 'firstName', 'lastName', 'email'],
        },
      ],
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    const canBypassProjectCheck =
      actor.isSuperAdmin || actor.roles.includes('org_admin') || actor.roles.includes('hr_admin');
    if (!canBypassProjectCheck) {
      await this.projectsService.verifyProjectAccess(actor, task.projectId);
    }

    const recipients = await this.resolveTaskRecipients(task, dto.assigneeIds);
    if (recipients.length === 0) {
      throw new BadRequestException(
        'No assignees with an email address were found for this task',
      );
    }

    const sender = await this.userModel.findByPk(actor.userId, {
      attributes: ['id', 'firstName', 'lastName', 'email'],
    });
    const senderName = sender
      ? `${sender.firstName ?? ''} ${sender.lastName ?? ''}`.trim() || sender.email
      : actor.email;

    return this.sendRemindersForTask({
      task,
      recipients,
      reminderType: 'manual',
      reminderDate: this.getTodayDateString(),
      sentByUserId: actor.userId,
      senderName,
      customMessage: dto.message ?? null,
    });
  }

  async listReminders(actor: AuthenticatedUser, taskId: string) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
      attributes: ['id', 'projectId'],
    });
    if (!task) {
      throw new NotFoundException('Task not found');
    }

    return this.reminderModel.findAll({
      where: { organizationId: actor.organizationId, taskId },
      include: [
        {
          model: User,
          as: 'sentBy',
          attributes: ['id', 'firstName', 'lastName', 'email'],
        },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  @Cron(process.env.TASK_REMINDER_CRON || '0 9 * * *')
  async processDueTodayReminders(): Promise<{ tasksProcessed: number; emailsSent: number }> {
    if (this.configService.get<string>('NODE_ENV') === 'test') {
      return { tasksProcessed: 0, emailsSent: 0 };
    }
    if (this.configService.get<string>('TASK_REMINDER_ENABLED', 'true') === 'false') {
      return { tasksProcessed: 0, emailsSent: 0 };
    }

    const today = this.getTodayDateString();
    const dueTasks = await this.taskModel.findAll({
      where: {
        dueDate: today,
        completedAt: null,
      },
      include: [
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: TaskStatus, attributes: ['id', 'name', 'isClosed'] },
        {
          model: Employee,
          as: 'primaryAssignee',
          attributes: ['id', 'userId', 'firstName', 'lastName', 'email'],
        },
      ],
    });

    const openDueTasks = dueTasks.filter((t) => !t.status?.isClosed);
    if (openDueTasks.length === 0) {
      return { tasksProcessed: 0, emailsSent: 0 };
    }

    const existing = await this.reminderModel.findAll({
      where: {
        taskId: { [Op.in]: openDueTasks.map((t) => t.id) },
        reminderType: 'due_today',
        reminderDate: today,
      },
      attributes: ['taskId'],
    });
    const alreadyRemindedIds = new Set(existing.map((r) => r.taskId));

    let tasksProcessed = 0;
    let totalEmailsSent = 0;

    for (const task of openDueTasks) {
      if (alreadyRemindedIds.has(task.id)) continue;

      const recipients = await this.resolveTaskRecipients(task);
      if (recipients.length === 0) continue;

      const res = await this.sendRemindersForTask({
        task,
        recipients,
        reminderType: 'due_today',
        reminderDate: today,
        sentByUserId: null,
      });
      tasksProcessed += 1;
      totalEmailsSent += res.emailsSent;
    }

    if (tasksProcessed > 0) {
      this.logger.log(
        `Automatic due-today reminders (${today}): processed ${tasksProcessed} task(s), sent ${totalEmailsSent} email(s)`,
      );
    }

    return { tasksProcessed, emailsSent: totalEmailsSent };
  }
}
