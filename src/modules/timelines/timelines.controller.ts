import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { TimelinesService } from './timelines.service';

@ApiTags('Timeline & Gantt')
@ApiBearerAuth()
@Controller('timeline')
export class TimelinesController {
  constructor(private readonly service: TimelinesService) {}

  @Get()
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get project timeline items, milestones, and dependencies' })
  getTimeline(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { projectId?: string; assigneeId?: string; statusId?: string },
  ) {
    return this.service.getTimeline(user, query);
  }
}
