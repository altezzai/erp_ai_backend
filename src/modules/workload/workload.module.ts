import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Task } from '../tasks/models/task.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { Organization } from '../organizations/models/organization.model';
import { WorkloadService } from './workload.service';
import { WorkloadController } from './workload.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([Employee, Department, Task, TaskAssignee, Worklog, Organization]),
  ],
  controllers: [WorkloadController],
  providers: [WorkloadService],
  exports: [WorkloadService],
})
export class WorkloadModule {}
