import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { Task } from '../tasks/models/task.model';
import { ManagementAlert } from '../management-alerts/models/management-alert.model';
import { AutomationRule } from '../automation-engine/models/automation.model';
import { AttendanceModule } from '../attendance/attendance.module';
import { WorkloadModule } from '../workload/workload.module';
import { PerformanceAnalyticsModule } from '../performance-analytics/performance-analytics.module';
import { ApprovalsModule } from '../approvals/approvals.module';
import { ManagementDashboardService } from './management-dashboard.service';
import { ManagementDashboardController } from './management-dashboard.controller';

@Module({
  imports: [
    AttendanceModule,
    WorkloadModule,
    PerformanceAnalyticsModule,
    ApprovalsModule,
    SequelizeModule.forFeature([Employee, Project, Task, ManagementAlert, AutomationRule]),
  ],
  controllers: [ManagementDashboardController],
  providers: [ManagementDashboardService],
})
export class ManagementDashboardModule {}
