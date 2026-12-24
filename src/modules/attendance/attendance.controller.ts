import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { AttendanceService } from './attendance.service';

@ApiTags('Attendance')
@ApiBearerAuth()
@Controller('attendance')
export class AttendanceController {
  constructor(private readonly service: AttendanceService) {}

  @Post('check-in')
  @ApiOperation({ summary: 'Employee server-timestamped check-in' })
  checkIn(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto?: { workMode?: 'office' | 'wfh' | 'remote'; notes?: string },
  ) {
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

  @Get('summary')
  @RequirePermissions('attendance.view')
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
}
