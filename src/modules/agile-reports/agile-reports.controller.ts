import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { AgileReportsService } from './agile-reports.service';

@ApiTags('Agile Reports')
@ApiBearerAuth()
@Controller('reports/agile')
export class AgileReportsController {
  constructor(private readonly service: AgileReportsService) {}

  @Get('burndown')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Sprint Burndown & Burnup series from actual task completions' })
  burndown(@CurrentUser() user: AuthenticatedUser, @Query('sprintId') sprintId: string) {
    return this.service.getBurndown(user, sprintId);
  }

  @Get('burnup')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Sprint Burnup series' })
  burnup(@CurrentUser() user: AuthenticatedUser, @Query('sprintId') sprintId: string) {
    return this.service.getBurndown(user, sprintId);
  }

  @Get('velocity')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Historical sprint velocity report' })
  velocity(
    @CurrentUser() user: AuthenticatedUser,
    @Query('boardId') boardId?: string,
    @Query('projectId') projectId?: string,
  ) {
    return this.service.getVelocity(user, boardId, projectId);
  }

  @Get('cumulative-flow')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Cumulative flow status distribution report' })
  cumulativeFlow(@CurrentUser() user: AuthenticatedUser, @Query('projectId') projectId?: string) {
    return this.service.getCumulativeFlow(user, projectId);
  }

  @Get('cycle-time')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Cycle time report from actual startedAt and completedAt timestamps' })
  cycleTime(@CurrentUser() user: AuthenticatedUser, @Query('projectId') projectId?: string) {
    return this.service.getCycleAndLeadTime(user, projectId);
  }

  @Get('lead-time')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Lead time report from actual createdAt and completedAt timestamps' })
  leadTime(@CurrentUser() user: AuthenticatedUser, @Query('projectId') projectId?: string) {
    return this.service.getCycleAndLeadTime(user, projectId);
  }

  @Get('estimated-vs-actual')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Estimated hours vs logged worklog hours report' })
  estimatedVsActual(@CurrentUser() user: AuthenticatedUser, @Query('projectId') projectId?: string) {
    return this.service.getEstimatedVsActual(user, projectId);
  }
}
