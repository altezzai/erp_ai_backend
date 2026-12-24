import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { EmployeeFeedback, OneToOneMeeting } from './models/feedback.model';
import { Employee } from '../employees/models/employee.model';
import { FeedbackService } from './feedback.service';
import { FeedbackController } from './feedback.controller';

@Module({
  imports: [SequelizeModule.forFeature([OneToOneMeeting, EmployeeFeedback, Employee])],
  controllers: [FeedbackController],
  providers: [FeedbackService],
  exports: [FeedbackService, SequelizeModule],
})
export class FeedbackModule {}
