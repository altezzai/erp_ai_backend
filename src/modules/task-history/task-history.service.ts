import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { TaskHistory } from './models/task-history.model';
import { User } from '../users/models/user.model';
import { ProjectActivityService } from '../project-activity/project-activity.service';

export interface RecordTaskHistoryInput {
  organizationId: string;
  projectId: string;
  taskId: string;
  userId?: string | null;
  actionType: string;
  fieldChanged?: string | null;
  previousValue?: string | null;
  newValue?: string | null;
  summary: string;
  alsoLogProjectActivity?: boolean;
}

@Injectable()
export class TaskHistoryService {
  constructor(
    @InjectModel(TaskHistory)
    private readonly historyModel: typeof TaskHistory,
    private readonly projectActivityService: ProjectActivityService,
  ) {}

  async record(input: RecordTaskHistoryInput) {
    const entry = await this.historyModel.create({
      organizationId: input.organizationId,
      projectId: input.projectId,
      taskId: input.taskId,
      userId: input.userId ?? null,
      actionType: input.actionType,
      fieldChanged: input.fieldChanged ?? null,
      previousValue: input.previousValue ?? null,
      newValue: input.newValue ?? null,
      summary: input.summary,
    } as TaskHistory);

    if (input.alsoLogProjectActivity !== false) {
      await this.projectActivityService.log({
        organizationId: input.organizationId,
        projectId: input.projectId,
        taskId: input.taskId,
        userId: input.userId ?? null,
        activityType: input.actionType,
        summary: input.summary,
      });
    }

    return entry;
  }

  async findForTask(organizationId: string, taskId: string) {
    return this.historyModel.findAll({
      where: { organizationId, taskId },
      include: [
        { model: User, as: 'user', attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] },
      ],
      order: [['createdAt', 'DESC']],
      limit: 100,
    });
  }
}
