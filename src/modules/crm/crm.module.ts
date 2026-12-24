import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Customer, CrmLead, CrmOpportunity } from './models/crm.model';
import { Project } from '../projects/models/project.model';
import { AuditGovernanceModule } from '../audit-governance/audit-governance.module';
import { CrmService } from './crm.service';
import { CrmController } from './crm.controller';

@Module({
  imports: [SequelizeModule.forFeature([Customer, CrmLead, CrmOpportunity, Project]), AuditGovernanceModule],
  controllers: [CrmController],
  providers: [CrmService],
  exports: [CrmService],
})
export class CrmModule {}
