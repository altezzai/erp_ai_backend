import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { LeaveType } from './models/leave-type.model';
import { EmployeeLeaveBalance } from './models/employee-leave-balance.model';
import { LeaveRequest } from './models/leave-request.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { Employee } from '../employees/models/employee.model';
import { User } from '../users/models/user.model';
import { Role } from '../roles/models/role.model';
import { LeaveManagementService } from './leave-management.service';
import { LeaveManagementController } from './leave-management.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      LeaveType,
      EmployeeLeaveBalance,
      LeaveRequest,
      AttendanceRecord,
      Employee,
      User,
      Role,
    ]),
  ],
  controllers: [LeaveManagementController],
  providers: [LeaveManagementService],
  exports: [LeaveManagementService, SequelizeModule],
})
export class LeaveManagementModule {}
