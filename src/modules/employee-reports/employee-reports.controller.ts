import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { EmployeeReportsService } from './employee-reports.service';

@ApiTags('Employee Daily & Weekly Reports')
@ApiBearerAuth()
@Controller('employee-reports')
export class EmployeeReportsController {
  constructor(private readonly service: EmployeeReportsService) {}

  @Get()
  @ApiOperation({ summary: 'List employee daily and weekly reports' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { reportType?: string; employeeId?: string; status?: string },
  ) {
    return this.service.findAll(user, query);
  }

  @Get('weekly-draft')
  @ApiOperation({ summary: 'Auto-generate a weekly report draft from actual tasks and worklogs' })
  weeklyDraft(@CurrentUser() user: AuthenticatedUser) {
    return this.service.generateWeeklyDraft(user);
  }

  @Post('daily')
  @RequirePermissions('reports.submit')
  @ApiOperation({ summary: 'Submit a daily work report' })
  submitDaily(@CurrentUser() user: AuthenticatedUser, @Body() dto: any) {
    return this.service.submitReport(user, 'daily', dto);
  }

  @Post('weekly')
  @RequirePermissions('reports.submit')
  @ApiOperation({ summary: 'Submit a weekly work report' })
  submitWeekly(@CurrentUser() user: AuthenticatedUser, @Body() dto: any) {
    return this.service.submitReport(user, 'weekly', dto);
  }

  @Patch(':id/review')
  @RequirePermissions('reports.review')
  @ApiOperation({ summary: 'Manager reviews or requests changes on an employee report' })
  review(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: { status: 'reviewed' | 'changes_requested'; managerFeedback?: string },
  ) {
    return this.service.reviewReport(user, id, dto);
  }
}
