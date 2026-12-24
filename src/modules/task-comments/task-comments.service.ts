import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { TaskComment } from './models/task-comment.model';
import { CommentReaction } from './models/comment-reaction.model';
import { Task } from '../tasks/models/task.model';
import { User } from '../users/models/user.model';
import { TaskWatcher } from '../task-watchers/models/task-watcher.model';
import { ProjectsService } from '../projects/projects.service';
import { TaskHistoryService } from '../task-history/task-history.service';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class TaskCommentsService {
  constructor(
    @InjectModel(TaskComment) private readonly commentModel: typeof TaskComment,
    @InjectModel(CommentReaction) private readonly reactionModel: typeof CommentReaction,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskWatcher) private readonly watcherModel: typeof TaskWatcher,
    private readonly projectsService: ProjectsService,
    private readonly taskHistoryService: TaskHistoryService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async findForTask(actor: AuthenticatedUser, taskId: string) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    return this.commentModel.findAll({
      where: { organizationId: actor.organizationId, taskId, parentCommentId: null },
      include: [
        { model: User, as: 'author', attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] },
        { model: CommentReaction, include: [{ model: User, attributes: ['id', 'firstName', 'lastName'] }] },
        {
          model: TaskComment,
          as: 'replies',
          include: [
            { model: User, as: 'author', attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] },
            { model: CommentReaction },
          ],
        },
      ],
      order: [['createdAt', 'ASC']],
    });
  }

  async create(
    actor: AuthenticatedUser,
    taskId: string,
    dto: { body: string; parentCommentId?: string | null; mentionedUserIds?: string[] },
  ) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    const mentioned = Array.from(new Set(dto.mentionedUserIds ?? []));
    const comment = await this.commentModel.create({
      organizationId: actor.organizationId,
      taskId: task.id,
      parentCommentId: dto.parentCommentId ?? null,
      authorUserId: actor.userId,
      body: dto.body.trim(),
      mentionedUserIds: mentioned,
      isEdited: false,
    } as TaskComment);

    await this.taskHistoryService.record({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      userId: actor.userId,
      actionType: 'comment_added',
      summary: `Commented on ${task.taskKey}`,
    });

    // Notify mentioned users first (deduplicated against watchers)
    const notified = new Set<string>([actor.userId]);
    for (const userId of mentioned) {
      if (notified.has(userId)) continue;
      notified.add(userId);
      await this.notificationsService.create({
        organizationId: actor.organizationId,
        userId,
        title: `Mentioned in ${task.taskKey}`,
        message: `You were mentioned in a comment on "${task.title}".`,
        type: 'info',
        link: `/tasks?taskId=${task.id}`,
      });
    }

    // Notify task watchers
    const watchers = await this.watcherModel.findAll({ where: { taskId: task.id } });
    for (const w of watchers) {
      if (notified.has(w.userId)) continue;
      notified.add(w.userId);
      await this.notificationsService.create({
        organizationId: actor.organizationId,
        userId: w.userId,
        title: `New comment on ${task.taskKey}`,
        message: `A new comment was posted on "${task.title}".`,
        type: 'info',
        link: `/tasks?taskId=${task.id}`,
      });
    }

    return this.commentModel.findByPk(comment.id, {
      include: [
        { model: User, as: 'author', attributes: ['id', 'firstName', 'lastName', 'email', 'avatarUrl'] },
        { model: CommentReaction },
      ],
    });
  }

  async update(actor: AuthenticatedUser, commentId: string, body: string) {
    const comment = await this.commentModel.findOne({
      where: { id: commentId, organizationId: actor.organizationId },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorUserId !== actor.userId && !actor.isSuperAdmin) {
      throw new ForbiddenException('You can only edit your own comments');
    }
    await comment.update({ body: body.trim(), isEdited: true });
    return comment;
  }

  async remove(actor: AuthenticatedUser, commentId: string) {
    const comment = await this.commentModel.findOne({
      where: { id: commentId, organizationId: actor.organizationId },
    });
    if (!comment) throw new NotFoundException('Comment not found');
    if (comment.authorUserId !== actor.userId && !actor.isSuperAdmin) {
      throw new ForbiddenException('You can only delete your own comments');
    }
    await comment.destroy();
    return { deleted: true };
  }

  async toggleReaction(actor: AuthenticatedUser, commentId: string, emoji: string) {
    const comment = await this.commentModel.findOne({
      where: { id: commentId, organizationId: actor.organizationId },
    });
    if (!comment) throw new NotFoundException('Comment not found');

    const existing = await this.reactionModel.findOne({
      where: { commentId, userId: actor.userId, emoji },
    });
    if (existing) {
      await existing.destroy();
      return { reacted: false, emoji };
    }
    await this.reactionModel.create({
      commentId,
      userId: actor.userId,
      emoji,
    } as CommentReaction);
    return { reacted: true, emoji };
  }
}
