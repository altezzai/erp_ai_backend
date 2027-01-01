import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AttendanceRecord } from './models/attendance-record.model';
import { AttendanceCorrectionRequest } from './models/attendance-correction.model';
import { WeeklyHourTarget } from './models/weekly-hour-target.model';
import { WfhRequest } from './models/wfh-request.model';
import { Employee } from '../employees/models/employee.model';
import { Organization } from '../organizations/models/organization.model';
import { User } from '../users/models/user.model';
import { Role } from '../roles/models/role.model';
import { AttendanceService } from './attendance.service';
import { WeeklyTargetsService } from './weekly-targets.service';
import { WfhRequestsService } from './wfh-requests.service';
import { AttendanceController } from './attendance.controller';
import { WfhRequestsController } from './wfh-requests.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      AttendanceRecord,
      AttendanceCorrectionRequest,
      WeeklyHourTarget,
      WfhRequest,
      Employee,
      Organization,
      User,
      Role,
    ]),
  ],
  controllers: [AttendanceController, WfhRequestsController],
  providers: [AttendanceService, WeeklyTargetsService, WfhRequestsService],
  exports: [AttendanceService, WeeklyTargetsService, WfhRequestsService, SequelizeModule],
})
export class AttendanceModule {}
