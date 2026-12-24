import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { WorklogsService } from './worklogs.service';

@ApiTags('Worklogs & Time Tracking')
@ApiBearerAuth()
@Controller()
export class WorklogsController {
  constructor(private readonly service: WorklogsService) {}

  @Get('worklogs')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Query organization worklogs by employee, project, or date range' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { employeeId?: string; projectId?: string; fromDate?: string; toDate?: string },
  ) {
    return this.service.findAll(user, query);
  }

  @Get('worklogs/active-timer')
  @ApiOperation({ summary: 'Get authenticated employee current running timer' })
  getActiveTimer(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyActiveTimer(user);
  }

  @Post('tasks/:taskId/worklogs')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Add a manual worklog entry to a task' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body() dto: { workDate?: string; durationMinutes: number; description?: string; isBillable?: boolean },
  ) {
    return this.service.create(user, taskId, dto);
  }

  @Get('tasks/:taskId/worklogs')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get worklogs and estimated/spent/remaining summary for a task' })
  findForTask(@CurrentUser() user: AuthenticatedUser, @Param('taskId') taskId: string) {
    return this.service.findForTask(user, taskId);
  }

  @Patch('worklogs/:id')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Edit a worklog entry (owner or admin)' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: { durationMinutes?: number; description?: string; workDate?: string; isBillable?: boolean },
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('worklogs/:id')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Delete a worklog entry (owner or admin)' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }

  @Post('tasks/:taskId/timer/start')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Start a live worklog timer on a task' })
  startTimer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body('description') description?: string,
  ) {
    return this.service.startTimer(user, taskId, description);
  }

  @Post('tasks/:taskId/timer/stop')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Stop the running timer on a task and save worklog' })
  stopTimer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body('description') description?: string,
  ) {
    return this.service.stopTimer(user, taskId, description);
  }
}
