import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Project } from './models/project.model';
import { ProjectMember } from '../project-members/models/project-member.model';
import { Employee } from '../employees/models/employee.model';
import { Task } from '../tasks/models/task.model';
import { Team } from '../teams/models/team.model';
import { TeamMember } from '../teams/models/team-member.model';
import { ProjectsService } from './projects.service';
import { ProjectsController } from './projects.controller';

@Module({
  imports: [SequelizeModule.forFeature([Project, ProjectMember, Employee, Task, Team, TeamMember])],
  controllers: [ProjectsController],
  providers: [ProjectsService],
  exports: [ProjectsService, SequelizeModule],
})
export class ProjectsModule {}
