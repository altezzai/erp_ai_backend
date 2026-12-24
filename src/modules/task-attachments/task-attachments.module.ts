import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { TaskAttachment } from './models/task-attachment.model';
import { Task } from '../tasks/models/task.model';
import { ProjectsModule } from '../projects/projects.module';
import { TaskAttachmentsService } from './task-attachments.service';
import { TaskAttachmentsController } from './task-attachments.controller';

@Module({
  imports: [ProjectsModule, SequelizeModule.forFeature([TaskAttachment, Task])],
  controllers: [TaskAttachmentsController],
  providers: [TaskAttachmentsService],
  exports: [TaskAttachmentsService],
})
export class TaskAttachmentsModule {}
