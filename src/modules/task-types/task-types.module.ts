import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { TaskType } from './models/task-type.model';
import { TaskStatus } from './models/task-status.model';
import { TaskTypesService } from './task-types.service';
import { TaskTypesController } from './task-types.controller';

@Module({
  imports: [SequelizeModule.forFeature([TaskType, TaskStatus])],
  controllers: [TaskTypesController],
  providers: [TaskTypesService],
  exports: [TaskTypesService, SequelizeModule],
})
export class TaskTypesModule {}
