import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { FeedbackService } from './feedback.service';

@ApiTags('1:1 Meetings & Feedback')
@ApiBearerAuth()
@Controller()
export class FeedbackController {
  constructor(private readonly service: FeedbackService) {}

  @Get('meetings')
  @ApiOperation({ summary: 'List 1:1 meetings (private manager notes strictly masked for employees)' })
  findMeetings(@CurrentUser() user: AuthenticatedUser, @Query('employeeId') employeeId?: string) {
    return this.service.findMeetings(user, employeeId);
  }

  @Post('meetings')
  @RequirePermissions('feedback.manage')
  @ApiOperation({ summary: 'Schedule a 1:1 meeting' })
  createMeeting(@CurrentUser() user: AuthenticatedUser, @Body() dto: any) {
    return this.service.createMeeting(user, dto);
  }

  @Patch('meetings/:id')
  @RequirePermissions('feedback.manage')
  @ApiOperation({ summary: 'Update 1:1 meeting notes, action items, or status' })
  updateMeeting(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: any) {
    return this.service.updateMeeting(user, id, dto);
  }

  @Get('feedback')
  @ApiOperation({ summary: 'List employee feedback (respects private HR note permissions)' })
  findFeedback(@CurrentUser() user: AuthenticatedUser, @Query('employeeId') employeeId?: string) {
    return this.service.findFeedback(user, employeeId);
  }

  @Post('feedback')
  @RequirePermissions('feedback.manage')
  @ApiOperation({ summary: 'Record feedback for an employee' })
  addFeedback(@CurrentUser() user: AuthenticatedUser, @Body() dto: any) {
    return this.service.addFeedback(user, dto);
  }
}
