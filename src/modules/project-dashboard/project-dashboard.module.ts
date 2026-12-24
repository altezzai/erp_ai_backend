import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Task } from '../tasks/models/task.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { ProjectActivity } from '../project-activity/models/project-activity.model';
import { ProjectsModule } from '../projects/projects.module';
import { ProjectDashboardService } from './project-dashboard.service';
import { ProjectDashboardController } from './project-dashboard.controller';

@Module({
  imports: [
    ProjectsModule,
    SequelizeModule.forFeature([Task, ProjectMilestone, ProjectActivity]),
  ],
  controllers: [ProjectDashboardController],
  providers: [ProjectDashboardService],
})
export class ProjectDashboardModule {}
