import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { AutomationExecution, AutomationRule } from './models/automation.model';
import { ManagementAlert } from '../management-alerts/models/management-alert.model';
import { AutomationEngineService } from './automation-engine.service';
import { AutomationEngineController } from './automation-engine.controller';

@Module({
  imports: [SequelizeModule.forFeature([AutomationRule, AutomationExecution, ManagementAlert])],
  controllers: [AutomationEngineController],
  providers: [AutomationEngineService],
  exports: [AutomationEngineService, SequelizeModule],
})
export class AutomationEngineModule {}
