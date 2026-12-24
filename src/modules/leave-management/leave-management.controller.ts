import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { LeaveManagementService } from './leave-management.service';

@ApiTags('Leave Management')
@ApiBearerAuth()
@Controller()
export class LeaveManagementController {
  constructor(private readonly service: LeaveManagementService) {}

  @Get('leave-types')
  @ApiOperation({ summary: 'List organization leave types' })
  findTypes(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findTypes(user.organizationId);
  }

  @Get('leave-balances')
  @ApiOperation({ summary: 'Get employee leave balances for current or specified year' })
  getBalances(
    @CurrentUser() user: AuthenticatedUser,
    @Query('employeeId') employeeId?: string,
    @Query('year') year?: string,
  ) {
    return this.service.getBalances(user, employeeId, year ? Number(year) : undefined);
  }

  @Post('leave-requests')
  @RequirePermissions('leave.apply')
  @ApiOperation({ summary: 'Apply for leave with balance validation' })
  apply(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    dto: { leaveTypeId: string; startDate: string; endDate: string; isHalfDay?: boolean; reason: string },
  ) {
    return this.service.apply(user, dto);
  }

  @Get('leave-requests')
  @ApiOperation({ summary: 'List leave requests (own or organization-wide for approvers)' })
  findRequests(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { status?: string; employeeId?: string },
  ) {
    return this.service.findRequests(user, query);
  }

  @Patch('leave-requests/:id/approve')
  @RequirePermissions('leave.approve')
  @ApiOperation({ summary: 'Approve a leave request (deducts balance & updates availability)' })
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    return this.service.review(user, id, 'approved', reviewNote);
  }

  @Patch('leave-requests/:id/reject')
  @RequirePermissions('leave.approve')
  @ApiOperation({ summary: 'Reject a leave request' })
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    return this.service.review(user, id, 'rejected', reviewNote);
  }

  @Patch('leave-requests/:id/cancel')
  @ApiOperation({ summary: 'Cancel own pending leave request' })
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.cancel(user, id);
  }
}
