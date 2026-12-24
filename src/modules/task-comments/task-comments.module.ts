import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { TaskComment } from './models/task-comment.model';
import { CommentReaction } from './models/comment-reaction.model';
import { Task } from '../tasks/models/task.model';
import { TaskWatcher } from '../task-watchers/models/task-watcher.model';
import { ProjectsModule } from '../projects/projects.module';
import { TaskCommentsService } from './task-comments.service';
import { TaskCommentsController } from './task-comments.controller';

@Module({
  imports: [
    ProjectsModule,
    SequelizeModule.forFeature([TaskComment, CommentReaction, Task, TaskWatcher]),
  ],
  controllers: [TaskCommentsController],
  providers: [TaskCommentsService],
  exports: [TaskCommentsService],
})
export class TaskCommentsModule {}
