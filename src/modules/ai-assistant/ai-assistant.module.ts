import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AiConversation, AiMessage, AiProviderConfig, AiUsageLog } from './models/ai.model';
import { Task } from '../tasks/models/task.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { Project } from '../projects/models/project.model';
import { Invoice } from '../billing/models/billing.model';
import { LeaveRequest } from '../leave-management/models/leave-request.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { EnterpriseDocument } from '../document-management/models/document-contract.model';
import { DocumentManagementModule } from '../document-management/document-management.module';
import { WorkloadModule } from '../workload/workload.module';
import { AuditGovernanceModule } from '../audit-governance/audit-governance.module';
import { AiProviderAdapter } from './ai-provider.adapter';
import { AiAssistantService } from './ai-assistant.service';
import { AiAssistantController } from './ai-assistant.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      AiProviderConfig,
      AiConversation,
      AiMessage,
      AiUsageLog,
      Task,
      TaskAssignee,
      Project,
      Invoice,
      LeaveRequest,
      AttendanceRecord,
      EnterpriseDocument,
    ]),
    DocumentManagementModule,
    WorkloadModule,
    AuditGovernanceModule,
  ],
  controllers: [AiAssistantController],
  providers: [AiProviderAdapter, AiAssistantService],
  exports: [AiAssistantService],
})
export class AiAssistantModule {}
