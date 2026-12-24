import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Task } from '../tasks/models/task.model';
import { TaskDependency } from '../task-dependencies/models/task-dependency.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { ProjectsModule } from '../projects/projects.module';
import { TimelinesService } from './timelines.service';
import { TimelinesController } from './timelines.controller';

@Module({
  imports: [
    ProjectsModule,
    SequelizeModule.forFeature([Task, TaskDependency, ProjectMilestone]),
  ],
  controllers: [TimelinesController],
  providers: [TimelinesService],
})
export class TimelinesModule {}
