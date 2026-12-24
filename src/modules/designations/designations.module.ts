import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Designation } from './models/designation.model';
import { DesignationsService } from './designations.service';
import { DesignationsController } from './designations.controller';

@Module({
  imports: [SequelizeModule.forFeature([Designation])],
  controllers: [DesignationsController],
  providers: [DesignationsService],
  exports: [DesignationsService, SequelizeModule],
})
export class DesignationsModule {}
