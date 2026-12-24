import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Contract, DocumentFolder, DocumentVersion, EnterpriseDocument } from './models/document-contract.model';
import { AuditGovernanceModule } from '../audit-governance/audit-governance.module';
import { DocumentManagementService } from './document-management.service';
import { DocumentManagementController } from './document-management.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([DocumentFolder, EnterpriseDocument, DocumentVersion, Contract]),
    AuditGovernanceModule,
  ],
  controllers: [DocumentManagementController],
  providers: [DocumentManagementService],
  exports: [DocumentManagementService],
})
export class DocumentManagementModule {}
