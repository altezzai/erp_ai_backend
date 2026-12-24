import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ManagementAlert } from './models/management-alert.model';
import { Task } from '../tasks/models/task.model';
import { WorkloadModule } from '../workload/workload.module';
import { ManagementAlertsService } from './management-alerts.service';
import { ManagementAlertsController } from './management-alerts.controller';

@Module({
  imports: [WorkloadModule, SequelizeModule.forFeature([ManagementAlert, Task])],
  controllers: [ManagementAlertsController],
  providers: [ManagementAlertsService],
  exports: [ManagementAlertsService, SequelizeModule],
})
export class ManagementAlertsModule {}
