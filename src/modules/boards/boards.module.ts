import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Board } from './models/board.model';
import { BoardColumn } from './models/board-column.model';
import { BoardMember } from './models/board-member.model';
import { Task } from '../tasks/models/task.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { Sprint } from '../sprints/models/sprint.model';
import { SprintTask } from '../sprints/models/sprint-task.model';
import { ProjectsModule } from '../projects/projects.module';
import { WorkflowsModule } from '../workflows/workflows.module';
import { BoardsService } from './boards.service';
import { BoardsController } from './boards.controller';

@Module({
  imports: [
    ProjectsModule,
    WorkflowsModule,
    SequelizeModule.forFeature([Board, BoardColumn, BoardMember, Task, TaskStatus, Sprint, SprintTask]),
  ],
  controllers: [BoardsController],
  providers: [BoardsService],
  exports: [BoardsService, SequelizeModule],
})
export class BoardsModule {}
