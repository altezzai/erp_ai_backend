import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { TaskHistory } from '../task-history/models/task-history.model';
import { TaskComment } from '../task-comments/models/task-comment.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { EmployeeGoal } from '../employee-goals/models/employee-goal.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { Organization } from '../organizations/models/organization.model';
import { PerformanceAnalyticsService } from './performance-analytics.service';
import { PerformanceAnalyticsController } from './performance-analytics.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Employee,
      Department,
      TaskAssignee,
      TaskHistory,
      TaskComment,
      Worklog,
      EmployeeGoal,
      AttendanceRecord,
      Organization,
    ]),
  ],
  controllers: [PerformanceAnalyticsController],
  providers: [PerformanceAnalyticsService],
  exports: [PerformanceAnalyticsService],
})
export class PerformanceAnalyticsModule {}
