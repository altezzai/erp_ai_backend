import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AttendanceRecord } from './models/attendance-record.model';
import { AttendanceCorrectionRequest } from './models/attendance-correction.model';
import { WeeklyHourTarget } from './models/weekly-hour-target.model';
import { Employee } from '../employees/models/employee.model';
import { Organization } from '../organizations/models/organization.model';
import { AttendanceService } from './attendance.service';
import { WeeklyTargetsService } from './weekly-targets.service';
import { AttendanceController } from './attendance.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      AttendanceRecord,
      AttendanceCorrectionRequest,
      WeeklyHourTarget,
      Employee,
      Organization,
    ]),
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService, WeeklyTargetsService],
  exports: [AttendanceService, WeeklyTargetsService, SequelizeModule],
})
export class AttendanceModule {}
