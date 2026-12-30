import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Employee } from './models/employee.model';
import { EmployeeDocument } from './models/employee-document.model';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { User } from '../users/models/user.model';
import { AuthModule } from '../auth/auth.module';
import { LeaveManagementModule } from '../leave-management/leave-management.module';
import { EmployeesService } from './employees.service';
import { EmployeesController } from './employees.controller';

@Module({
  imports: [
    AuthModule,
    LeaveManagementModule,
    SequelizeModule.forFeature([Employee, EmployeeDocument, Department, Designation, User]),
  ],
  controllers: [EmployeesController],
  providers: [EmployeesService],
  exports: [EmployeesService, SequelizeModule],
})
export class EmployeesModule {}
