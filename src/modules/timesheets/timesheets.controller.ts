import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { TimesheetsService } from './timesheets.service';

@ApiTags('Timesheets')
@ApiBearerAuth()
@Controller('timesheets')
export class TimesheetsController {
  constructor(private readonly service: TimesheetsService) {}

  @Get()
  @ApiOperation({ summary: 'List employee or team timesheets' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { employeeId?: string; status?: string },
  ) {
    return this.service.findAll(user, query);
  }

  @Post()
  @ApiOperation({ summary: 'Create or sync a draft timesheet from logged worklogs' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: { periodStart: string; periodEnd: string },
  ) {
    return this.service.createOrSync(user, dto);
  }

  @Post(':id/submit')
  @ApiOperation({ summary: 'Submit a draft timesheet for manager approval' })
  submit(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.submit(user, id);
  }

  @Post(':id/approve')
  @RequirePermissions('task.review')
  @ApiOperation({ summary: 'Approve a submitted timesheet' })
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    return this.service.review(user, id, 'approved', reviewNote);
  }

  @Post(':id/reject')
  @RequirePermissions('task.review')
  @ApiOperation({ summary: 'Reject a submitted timesheet with correction note' })
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    return this.service.review(user, id, 'rejected', reviewNote);
  }
}
