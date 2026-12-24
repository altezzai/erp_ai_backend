import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Sprint } from '../sprints/models/sprint.model';
import { SprintTask } from '../sprints/models/sprint-task.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { AgileReportsService } from './agile-reports.service';
import { AgileReportsController } from './agile-reports.controller';

@Module({
  imports: [SequelizeModule.forFeature([Sprint, SprintTask, Task, TaskStatus, Worklog])],
  controllers: [AgileReportsController],
  providers: [AgileReportsService],
})
export class AgileReportsModule {}
