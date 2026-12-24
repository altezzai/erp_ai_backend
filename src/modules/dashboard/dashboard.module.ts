import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Team } from '../teams/models/team.model';
import { ActivityLog } from '../activity-logs/models/activity-log.model';
import { UserInvitation } from '../auth/models/user-invitation.model';
import { Notification } from '../notifications/models/notification.model';
import { DashboardService } from './dashboard.service';
import { DashboardController } from './dashboard.controller';

@Module({
  imports: [
    SequelizeModule.forFeature([
      Employee,
      Department,
      Team,
      ActivityLog,
      UserInvitation,
      Notification,
    ]),
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
