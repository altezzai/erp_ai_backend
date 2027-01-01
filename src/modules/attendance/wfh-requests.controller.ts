import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CreateWfhRequestDto } from './dto/attendance.dto';
import { WfhRequestsService } from './wfh-requests.service';

@ApiTags('WFH Requests')
@ApiBearerAuth()
@Controller('wfh-requests')
export class WfhRequestsController {
  constructor(private readonly wfhRequestsService: WfhRequestsService) {}

  @Post()
  @ApiOperation({ summary: 'Submit a Work From Home (WFH) request' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateWfhRequestDto) {
    return this.wfhRequestsService.create(user, dto);
  }

  @Get('today')
  @ApiOperation({ summary: 'Check whether authenticated employee has an approved WFH request for today (IST)' })
  today(@CurrentUser() user: AuthenticatedUser) {
    return this.wfhRequestsService.getTodayStatus(user);
  }

  @Get()
  @ApiOperation({ summary: 'List WFH requests (org-wide for Admin/HR approvers, own for employees)' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { status?: string; employeeId?: string },
  ) {
    return this.wfhRequestsService.findAll(user, query);
  }

  @Patch(':id/approve')
  @ApiOperation({ summary: 'Approve a WFH request (requires attendance.manage or leave.approve)' })
  approve(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    return this.wfhRequestsService.review(user, id, 'approved', reviewNote);
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Reject a WFH request (requires attendance.manage or leave.approve)' })
  reject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('reviewNote') reviewNote?: string,
  ) {
    return this.wfhRequestsService.review(user, id, 'rejected', reviewNote);
  }
}
