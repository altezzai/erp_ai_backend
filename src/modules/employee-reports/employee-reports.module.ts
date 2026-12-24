import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { EmployeeReport } from './models/employee-report.model';
import { Employee } from '../employees/models/employee.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { EmployeeReportsService } from './employee-reports.service';
import { EmployeeReportsController } from './employee-reports.controller';

@Module({
  imports: [SequelizeModule.forFeature([EmployeeReport, Employee, TaskAssignee, Worklog])],
  controllers: [EmployeeReportsController],
  providers: [EmployeeReportsService],
  exports: [EmployeeReportsService, SequelizeModule],
})
export class EmployeeReportsModule {}
