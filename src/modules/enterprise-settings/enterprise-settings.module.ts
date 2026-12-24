import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { CustomFieldDefinition, EnterpriseTemplate } from './models/enterprise-config.model';
import { EnterpriseSettingsService } from './enterprise-settings.service';
import { EnterpriseSettingsController } from './enterprise-settings.controller';

@Module({
  imports: [SequelizeModule.forFeature([CustomFieldDefinition, EnterpriseTemplate])],
  controllers: [EnterpriseSettingsController],
  providers: [EnterpriseSettingsService],
  exports: [EnterpriseSettingsService],
})
export class EnterpriseSettingsModule {}
