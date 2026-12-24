import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { TaskLabel } from './models/task-label.model';
import { TaskLabelAssignment } from './models/task-label-assignment.model';
import { TaskLabelsService } from './task-labels.service';
import { TaskLabelsController } from './task-labels.controller';

@Module({
  imports: [SequelizeModule.forFeature([TaskLabel, TaskLabelAssignment])],
  controllers: [TaskLabelsController],
  providers: [TaskLabelsService],
  exports: [TaskLabelsService, SequelizeModule],
})
export class TaskLabelsModule {}
