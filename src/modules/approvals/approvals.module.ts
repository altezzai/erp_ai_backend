import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { LeaveRequest } from '../leave-management/models/leave-request.model';
import { AttendanceCorrectionRequest } from '../attendance/models/attendance-correction.model';
import { Timesheet } from '../timesheets/models/timesheet.model';
import { EmployeeReport } from '../employee-reports/models/employee-report.model';
import { ApprovalsService } from './approvals.service';
import { ApprovalsController } from './approvals.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      LeaveRequest,
      AttendanceCorrectionRequest,
      Timesheet,
      EmployeeReport,
    ]),
  ],
  controllers: [ApprovalsController],
  providers: [ApprovalsService],
  exports: [ApprovalsService],
})
export class ApprovalsModule {}
