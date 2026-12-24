import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { EmployeeGoal } from './models/employee-goal.model';
import { EmployeeGoalsService } from './employee-goals.service';
import { EmployeeGoalsController } from './employee-goals.controller';

@Module({
  imports: [SequelizeModule.forFeature([EmployeeGoal])],
  controllers: [EmployeeGoalsController],
  providers: [EmployeeGoalsService],
  exports: [EmployeeGoalsService, SequelizeModule],
})
export class EmployeeGoalsModule {}
