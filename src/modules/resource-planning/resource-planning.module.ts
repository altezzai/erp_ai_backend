import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ResourceAllocation } from './models/resource-allocation.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { LeaveRequest } from '../leave-management/models/leave-request.model';
import { ResourcePlanningService } from './resource-planning.service';
import { ResourcePlanningController } from './resource-planning.controller';

@Module({
  imports: [SequelizeModule.forFeature([ResourceAllocation, Employee, Project, LeaveRequest])],
  controllers: [ResourcePlanningController],
  providers: [ResourcePlanningService],
  exports: [ResourcePlanningService],
})
export class ResourcePlanningModule {}
