import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProjectMilestone } from './models/project-milestone.model';
import { Task } from '../tasks/models/task.model';
import { ProjectsModule } from '../projects/projects.module';
import { ProjectMilestonesService } from './project-milestones.service';
import { ProjectMilestonesController } from './project-milestones.controller';

@Module({
  imports: [ProjectsModule, SequelizeModule.forFeature([ProjectMilestone, Task])],
  controllers: [ProjectMilestonesController],
  providers: [ProjectMilestonesService],
  exports: [ProjectMilestonesService, SequelizeModule],
})
export class ProjectMilestonesModule {}
