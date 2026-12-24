import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { BacklogItem } from './models/backlog-item.model';
import { Task } from '../tasks/models/task.model';
import { Sprint } from '../sprints/models/sprint.model';
import { SprintTask } from '../sprints/models/sprint-task.model';
import { BoardsModule } from '../boards/boards.module';
import { BacklogsService } from './backlogs.service';
import { BacklogsController } from './backlogs.controller';

@Module({
  imports: [
    BoardsModule,
    SequelizeModule.forFeature([BacklogItem, Task, Sprint, SprintTask]),
  ],
  controllers: [BacklogsController],
  providers: [BacklogsService],
  exports: [BacklogsService, SequelizeModule],
})
export class BacklogsModule {}
