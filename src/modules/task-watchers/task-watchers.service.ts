import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { TaskWatcher } from './models/task-watcher.model';
import { Task } from '../tasks/models/task.model';
import { User } from '../users/models/user.model';
import { ProjectsService } from '../projects/projects.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class TaskWatchersService {
  constructor(
    @InjectModel(TaskWatcher) private readonly watcherModel: typeof TaskWatcher,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(User) private readonly userModel: typeof User,
    private readonly projectsService: ProjectsService,
  ) {}

  async list(actor: AuthenticatedUser, taskId: string) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    return this.watcherModel.findAll({
      where: { organizationId: actor.organizationId, taskId },
      include: [{ model: User, attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] }],
    });
  }

  async addWatcher(actor: AuthenticatedUser, taskId: string, userId?: string) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    const targetUserId = userId || actor.userId;
    const user = await this.userModel.findOne({
      where: { id: targetUserId, organizationId: actor.organizationId },
    });
    if (!user) throw new NotFoundException('User not found in this organization');

    await this.watcherModel.findOrCreate({
      where: { taskId, userId: targetUserId },
      defaults: {
        organizationId: actor.organizationId,
        taskId,
        userId: targetUserId,
      } as TaskWatcher,
    });

    return this.list(actor, taskId);
  }

  async removeSelf(actor: AuthenticatedUser, taskId: string) {
    await this.watcherModel.destroy({
      where: { organizationId: actor.organizationId, taskId, userId: actor.userId },
    });
    return { watching: false };
  }

  async removeWatcher(actor: AuthenticatedUser, taskId: string, userId: string) {
    await this.watcherModel.destroy({
      where: { organizationId: actor.organizationId, taskId, userId },
    });
    return { removed: true };
  }
}
