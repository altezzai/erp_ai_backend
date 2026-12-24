import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Team } from './models/team.model';
import { TeamMember } from './models/team-member.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Organization } from '../organizations/models/organization.model';
import { TeamsService } from './teams.service';
import { TeamsController } from './teams.controller';

@Module({
  imports: [SequelizeModule.forFeature([Team, TeamMember, Employee, Department, Organization])],
  controllers: [TeamsController],
  providers: [TeamsService],
  exports: [TeamsService, SequelizeModule],
})
export class TeamsModule {}
