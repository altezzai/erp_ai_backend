import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ReportTemplate } from './models/report-template.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { Invoice } from '../billing/models/billing.model';
import { Customer } from '../crm/models/crm.model';
import { Branch } from '../branches/models/branch.model';
import { AdvancedReportingService } from './advanced-reporting.service';
import { AdvancedReportingController } from './advanced-reporting.controller';

@Module({
  imports: [SequelizeModule.forFeature([ReportTemplate, Employee, Project, Invoice, Customer, Branch])],
  controllers: [AdvancedReportingController],
  providers: [AdvancedReportingService],
  exports: [AdvancedReportingService],
})
export class AdvancedReportingModule {}
