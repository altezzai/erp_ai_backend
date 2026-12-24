import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Employee } from '../employees/models/employee.model';
import { Task } from '../tasks/models/task.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { Project } from '../projects/models/project.model';
import { ProjectMember } from '../project-members/models/project-member.model';
import { TaskHistory } from '../task-history/models/task-history.model';
import { MyWorkService } from './my-work.service';
import { MyWorkController } from './my-work.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Employee,
      Task,
      TaskAssignee,
      Project,
      ProjectMember,
      TaskHistory,
    ]),
  ],
  controllers: [MyWorkController],
  providers: [MyWorkService],
})
export class MyWorkModule {}
