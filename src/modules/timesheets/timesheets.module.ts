import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { Timesheet } from './models/timesheet.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { Employee } from '../employees/models/employee.model';
import { TimesheetsService } from './timesheets.service';
import { TimesheetsController } from './timesheets.controller';

@Module({
  imports: [SequelizeModule.forFeature([Timesheet, Worklog, Employee])],
  controllers: [TimesheetsController],
  providers: [TimesheetsService],
  exports: [TimesheetsService],
})
export class TimesheetsModule {}
