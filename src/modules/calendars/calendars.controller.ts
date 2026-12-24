import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CalendarsService } from './calendars.service';

@ApiTags('Calendar')
@ApiBearerAuth()
@Controller('calendar')
export class CalendarsController {
  constructor(private readonly service: CalendarsService) {}

  @Get('events')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get permission-aware calendar events (tasks, sprints, milestones)' })
  getEvents(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { from?: string; to?: string; projectId?: string; employeeId?: string; statusId?: string },
  ) {
    return this.service.getEvents(user, query);
  }
}
