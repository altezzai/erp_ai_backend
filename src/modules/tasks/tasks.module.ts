import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Task } from './models/task.model';
import { TaskChecklist } from './models/task-checklist.model';
import { TaskChecklistItem } from './models/task-checklist-item.model';
import { TaskReminder } from './models/task-reminder.model';
import { User } from '../users/models/user.model';
import { Project } from '../projects/models/project.model';
import { TaskType } from '../task-types/models/task-type.model';
import { TaskStatus } from '../task-types/models/task-status.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { TaskLabel } from '../task-labels/models/task-label.model';
import { TaskLabelAssignment } from '../task-labels/models/task-label-assignment.model';
import { TaskDependency } from '../task-dependencies/models/task-dependency.model';
import { TaskWatcher } from '../task-watchers/models/task-watcher.model';
import { Employee } from '../employees/models/employee.model';
import { ProjectsModule } from '../projects/projects.module';
import { TasksService } from './tasks.service';
import { TaskRemindersService } from './task-reminders.service';
import { TasksController } from './tasks.controller';

@Module({
  imports: [
    ProjectsModule,
    SequelizeModule.forFeature([
      Task,
      TaskChecklist,
      TaskChecklistItem,
      TaskReminder,
      User,
      Project,
      TaskType,
      TaskStatus,
      TaskAssignee,
      TaskLabel,
      TaskLabelAssignment,
      TaskDependency,
      TaskWatcher,
      Employee,
    ]),
  ],
  controllers: [TasksController],
  providers: [TasksService, TaskRemindersService],
  exports: [TasksService, TaskRemindersService, SequelizeModule],
})
export class TasksModule {}
