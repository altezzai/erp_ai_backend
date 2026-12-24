import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { ProjectMember } from './models/project-member.model';
import { Employee } from '../employees/models/employee.model';
import { TeamMember } from '../teams/models/team-member.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { ProjectsModule } from '../projects/projects.module';
import { ProjectMembersService } from './project-members.service';
import { ProjectMembersController } from './project-members.controller';

@Module({
  imports: [
    ProjectsModule,
    SequelizeModule.forFeature([ProjectMember, Employee, TeamMember, TaskAssignee]),
  ],
  controllers: [ProjectMembersController],
  providers: [ProjectMembersService],
  exports: [ProjectMembersService, SequelizeModule],
})
export class ProjectMembersModule {}
