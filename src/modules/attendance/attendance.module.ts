import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AttendanceRecord } from './models/attendance-record.model';
import { AttendanceCorrectionRequest } from './models/attendance-correction.model';
import { Employee } from '../employees/models/employee.model';
import { Organization } from '../organizations/models/organization.model';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([AttendanceRecord, AttendanceCorrectionRequest, Employee, Organization]),
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService],
  exports: [AttendanceService, SequelizeModule],
})
export class AttendanceModule {}
