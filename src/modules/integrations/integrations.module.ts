import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import {
  DevTaskLink,
  IntegrationSyncLog,
  IntegrationWebhookEvent,
  OrganizationIntegration,
} from './models/integration.model';
import { Task } from '../tasks/models/task.model';
import { AuditGovernanceModule } from '../audit-governance/audit-governance.module';
import { IntegrationsService } from './integrations.service';
import { IntegrationsController } from './integrations.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      OrganizationIntegration,
      IntegrationSyncLog,
      IntegrationWebhookEvent,
      DevTaskLink,
      Task,
    ]),
    AuditGovernanceModule,
  ],
  controllers: [IntegrationsController],
  providers: [IntegrationsService],
  exports: [IntegrationsService],
})
export class IntegrationsModule {}
