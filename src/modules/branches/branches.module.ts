import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Branch, BranchMember } from './models/branch.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Project } from '../projects/models/project.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { BranchesService } from './branches.service';
import { BranchesController } from './branches.controller';

@Module({
  imports: [SequelizeModule.forFeature([Branch, BranchMember, Employee, Department, Project, AttendanceRecord])],
  controllers: [BranchesController],
  providers: [BranchesService],
  exports: [BranchesService],
})
export class BranchesModule {}
