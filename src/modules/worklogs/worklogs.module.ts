import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Worklog } from './models/worklog.model';
import { ActiveTimer } from './models/active-timer.model';
import { Task } from '../tasks/models/task.model';
import { Employee } from '../employees/models/employee.model';
import { ProjectsModule } from '../projects/projects.module';
import { WorklogsService } from './worklogs.service';
import { WorklogsController } from './worklogs.controller';

@Module({
  imports: [
    ProjectsModule,
    SequelizeModule.forFeature([Worklog, ActiveTimer, Task, Employee]),
  ],
  controllers: [WorklogsController],
  providers: [WorklogsService],
  exports: [WorklogsService, SequelizeModule],
})
export class WorklogsModule {}
