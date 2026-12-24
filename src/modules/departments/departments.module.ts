import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Department } from './models/department.model';
import { Employee } from '../employees/models/employee.model';
import { Team } from '../teams/models/team.model';
import { DepartmentsService } from './departments.service';
import { DepartmentsController } from './departments.controller';

@Module({
  imports: [SequelizeModule.forFeature([Department, Employee, Team])],
  controllers: [DepartmentsController],
  providers: [DepartmentsService],
  exports: [DepartmentsService, SequelizeModule],
})
export class DepartmentsModule {}
