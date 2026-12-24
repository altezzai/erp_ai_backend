import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Task } from '../tasks/models/task.model';
import { TaskType } from '../task-types/models/task-type.model';
import { TasksModule } from '../tasks/tasks.module';
import { ProjectsModule } from '../projects/projects.module';
import { AgileService } from './agile.service';
import { AgileController } from './agile.controller';

@Module({
  imports: [ProjectsModule, TasksModule, SequelizeModule.forFeature([Task, TaskType])],
  controllers: [AgileController],
  providers: [AgileService],
  exports: [AgileService],
})
export class AgileModule {}
