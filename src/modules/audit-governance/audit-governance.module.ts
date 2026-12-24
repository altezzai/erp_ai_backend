import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AuditEvent, DataRetentionPolicy, SupportAccessSession } from './models/audit-governance.model';
import { AuditGovernanceService } from './audit-governance.service';
import { AuditGovernanceController } from './audit-governance.controller';

@Module({
  imports: [SequelizeModule.forFeature([AuditEvent, DataRetentionPolicy, SupportAccessSession])],
  controllers: [AuditGovernanceController],
  providers: [AuditGovernanceService],
  exports: [AuditGovernanceService],
})
export class AuditGovernanceModule {}
