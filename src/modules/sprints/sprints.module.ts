import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Sprint } from './models/sprint.model';
import { SprintTask } from './models/sprint-task.model';
import { Task } from '../tasks/models/task.model';
import { BoardsModule } from '../boards/boards.module';
import { SprintsService } from './sprints.service';
import { SprintsController } from './sprints.controller';

@Module({
  imports: [BoardsModule, SequelizeModule.forFeature([Sprint, SprintTask, Task])],
  controllers: [SprintsController],
  providers: [SprintsService],
  exports: [SprintsService, SequelizeModule],
})
export class SprintsModule {}
