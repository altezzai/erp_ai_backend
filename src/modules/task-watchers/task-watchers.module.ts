import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { TaskWatcher } from './models/task-watcher.model';
import { Task } from '../tasks/models/task.model';
import { User } from '../users/models/user.model';
import { ProjectsModule } from '../projects/projects.module';
import { TaskWatchersService } from './task-watchers.service';
import { TaskWatchersController } from './task-watchers.controller';

@Module({
  imports: [ProjectsModule, SequelizeModule.forFeature([TaskWatcher, Task, User])],
  controllers: [TaskWatchersController],
  providers: [TaskWatchersService],
  exports: [TaskWatchersService],
})
export class TaskWatchersModule {}
