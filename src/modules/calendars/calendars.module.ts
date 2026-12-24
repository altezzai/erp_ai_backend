import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Task } from '../tasks/models/task.model';
import { Sprint } from '../sprints/models/sprint.model';
import { ProjectMilestone } from '../project-milestones/models/project-milestone.model';
import { CalendarsService } from './calendars.service';
import { CalendarsController } from './calendars.controller';

@Module({
  imports: [SequelizeModule.forFeature([Task, Sprint, ProjectMilestone])],
  controllers: [CalendarsController],
  providers: [CalendarsService],
})
export class CalendarsModule {}
