import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { OrganizationSubscription, SubscriptionPlan } from './models/saas.model';
import { Organization } from '../organizations/models/organization.model';
import { User } from '../users/models/user.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { AiUsageLog } from '../ai-assistant/models/ai.model';
import { SupportAccessSession } from '../audit-governance/models/audit-governance.model';
import { AuditGovernanceModule } from '../audit-governance/audit-governance.module';
import { PlatformAdminService } from './platform-admin.service';
import { PlatformAdminController } from './platform-admin.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      SubscriptionPlan,
      OrganizationSubscription,
      Organization,
      User,
      Employee,
      Project,
      AiUsageLog,
      SupportAccessSession,
    ]),
    AuditGovernanceModule,
  ],
  controllers: [PlatformAdminController],
  providers: [PlatformAdminService],
  exports: [PlatformAdminService],
})
export class PlatformAdminModule {}
