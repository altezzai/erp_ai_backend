import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { AttendanceService } from './attendance.service';
import { WeeklyTargetsService } from './weekly-targets.service';
import {
  CheckInDto,
  UpdateAttendanceRecordDto,
  UpdateDefaultWeeklyTargetDto,
  UpsertAttendanceRecordDto,
  UpsertWeeklyTargetOverrideDto,
} from './dto/attendance.dto';

@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {
  constructor(
    private readonly service: AttendanceService,
    private readonly weeklyTargetsService: WeeklyTargetsService,
  ) {}

  @Post('check-in')
  @ApiOperation({ summary: 'Employee server-timestamped check-in (with optional office geofencing)' })
  checkIn(@CurrentUser() user: AuthenticatedUser, @Body() dto?: CheckInDto) {
    return this.service.checkIn(user, dto);
  }

  @Post('check-out')
  @ApiOperation({ summary: 'Employee server-timestamped check-out' })
  checkOut(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto?: { breakMinutes?: number; notes?: string },
  ) {
    return this.service.checkOut(user, dto);
  }

  @Get('my-records')
  @ApiOperation({ summary: 'Get authenticated employee attendance history and today status' })
  myRecords(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyRecords(user);
  }

  @Get('records')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'List organization attendance check-in/check-out records with filters and pagination' })
  findRecords(
    @CurrentUser() user: AuthenticatedUser,
    @Query()
    query: {
      employeeId?: string;
      departmentId?: string;
      startDate?: string;
      endDate?: string;
      status?: string;
      workMode?: string;
      page?: number | string;
      limit?: number | string;
    },
  ) {
    return this.service.getRecords(user, query);
  }

  @Post('records')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Manually create or update an employee attendance record (Admin/HR)' })
  upsertRecord(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpsertAttendanceRecordDto) {
    return this.service.upsertRecord(user, dto);
  }

  @Patch('records/:id')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Edit/correct an employee attendance record (Admin/HR)' })
  updateRecord(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateAttendanceRecordDto,
  ) {
    return this.service.updateRecord(user, id, dto);
  }

  @Get('summary')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Get organization attendance summary dashboard for a date' })
  summary(@CurrentUser() user: AuthenticatedUser, @Query('date') date?: string) {
    return this.service.getOrganizationSummary(user, date);
  }

  @Post('correction-request')
  @ApiOperation({ summary: 'Submit an attendance correction request' })
  requestCorrection(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    dto: { attendanceDate: string; requestedCheckIn?: string; requestedCheckOut?: string; reason: string },
  ) {
    return this.service.requestCorrection(user, dto);
  }

  @Patch('correction-requests/:id/approve')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Approve an attendance correction request' })
  approveCorrection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    return this.service.reviewCorrection(user, id, 'approved', reviewNote);
  }

  @Patch('correction-requests/:id/reject')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Reject an attendance correction request' })
  rejectCorrection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    return this.service.reviewCorrection(user, id, 'rejected', reviewNote);
  }

  // --- Weekly Target Hours ---
  @Get('weekly-targets/my')
  @ApiOperation({ summary: 'Get authenticated employee weekly target hours progress' })
  getMyWeeklyTarget(
    @CurrentUser() user: AuthenticatedUser,
    @Query('weekStart') weekStart?: string,
  ) {
    return this.weeklyTargetsService.getMyWeeklyTarget(user, weekStart);
  }

  @Get('weekly-targets')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Get organization weekly target hours progress (Admin/HR)' })
  getWeeklyTargets(
    @CurrentUser() user: AuthenticatedUser,
    @Query()
    query: {
      weekStart?: string;
      departmentId?: string;
      employeeId?: string;
      status?: 'achieved' | 'pending';
    },
  ) {
    return this.weeklyTargetsService.getWeeklyTargets(user, query);
  }

  @Put('weekly-targets/default')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Update organization default weekly target hours' })
  updateDefaultWeeklyTarget(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateDefaultWeeklyTargetDto,
  ) {
    return this.weeklyTargetsService.updateDefaultWeeklyTarget(user, dto);
  }

  @Post('weekly-targets/overrides')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Upsert a week-specific target hours override (org-wide or per employee)' })
  upsertWeeklyTargetOverride(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertWeeklyTargetOverrideDto,
  ) {
    return this.weeklyTargetsService.upsertOverride(user, dto);
  }

  @Delete('weekly-targets/overrides/:id')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Delete a week-specific target hours override' })
  deleteWeeklyTargetOverride(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.weeklyTargetsService.deleteOverride(user, id);
  }

  // --- Category-Wise Attendance Summary (Office / WFH / Remote) ---
  @Get('mode-summary/my')
  @ApiOperation({ summary: 'Get authenticated employee Office/WFH/Remote attendance summary' })
  getMyModeSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { startDate?: string; endDate?: string },
  ) {
    return this.service.getMyModeSummary(user, query);
  }

  @Get('mode-summary')
  @RequirePermissions('attendance.manage')
  @ApiOperation({ summary: 'Get organization Office/WFH/Remote attendance summary (Admin/HR)' })
  getModeSummary(
    @CurrentUser() user: AuthenticatedUser,
    @Query()
    query: { startDate?: string; endDate?: string; departmentId?: string; employeeId?: string },
  ) {
    return this.service.getModeSummary(user, query);
  }
}
