import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Workflow } from './models/workflow.model';
import { WorkflowTransition } from './models/workflow-transition.model';
import { WorkflowAssignment } from './models/workflow-assignment.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { WorkflowsService } from './workflows.service';
import { WorkflowsController } from './workflows.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([Workflow, WorkflowTransition, WorkflowAssignment, Task, TaskStatus]),
  ],
  controllers: [WorkflowsController],
  providers: [WorkflowsService],
  exports: [WorkflowsService, SequelizeModule],
})
export class WorkflowsModule {}
