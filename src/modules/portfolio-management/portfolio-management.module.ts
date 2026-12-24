import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import {
  PortfolioProject,
  PortfolioRisk,
  ProjectPortfolio,
  StrategicObjective,
} from './models/portfolio.model';
import { Project } from '../projects/models/project.model';
import { Task } from '../tasks/models/task.model';
import { ExpenseRequest } from '../expense-management/models/expense.model';
import { PortfolioManagementService } from './portfolio-management.service';
import { PortfolioManagementController } from './portfolio-management.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      ProjectPortfolio,
      PortfolioProject,
      StrategicObjective,
      PortfolioRisk,
      Project,
      Task,
      ExpenseRequest,
    ]),
  ],
  controllers: [PortfolioManagementController],
  providers: [PortfolioManagementService],
  exports: [PortfolioManagementService],
})
export class PortfolioManagementModule {}
