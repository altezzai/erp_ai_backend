import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { EmployeeCostRate, ExpenseCategory, ExpenseRequest } from './models/expense.model';
import { Project } from '../projects/models/project.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { AuditGovernanceModule } from '../audit-governance/audit-governance.module';
import { ExpenseManagementService } from './expense-management.service';
import { ExpenseManagementController } from './expense-management.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([ExpenseCategory, ExpenseRequest, EmployeeCostRate, Project, Worklog]),
    AuditGovernanceModule,
  ],
  controllers: [ExpenseManagementController],
  providers: [ExpenseManagementService],
  exports: [ExpenseManagementService],
})
export class ExpenseManagementModule {}
