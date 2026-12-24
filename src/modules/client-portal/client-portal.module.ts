import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import {
  ClientDeliverableApproval,
  ClientProjectAccess,
  ClientSupportRequest,
} from './models/client-portal.model';
import { Project } from '../projects/models/project.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { Task } from '../tasks/models/task.model';
import { Customer } from '../crm/models/crm.model';
import { ClientPortalService } from './client-portal.service';
import { ClientPortalController } from './client-portal.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      ClientProjectAccess,
      ClientDeliverableApproval,
      ClientSupportRequest,
      Project,
      ProjectMilestone,
      Task,
      Customer,
    ]),
  ],
  controllers: [ClientPortalController],
  providers: [ClientPortalService],
  exports: [ClientPortalService],
})
export class ClientPortalModule {}
