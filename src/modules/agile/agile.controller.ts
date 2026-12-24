import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { PriorityLevel } from '../projects/models/project.model';
import { TasksService } from '../tasks/tasks.service';
import { AgileService } from './agile.service';

@ApiTags('Agile (Epics & Stories)')
@ApiBearerAuth()
@Controller()
export class AgileController {
  constructor(
    private readonly agileService: AgileService,
    private readonly tasksService: TasksService,
  ) {}

  @Get('projects/:projectId/epics')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'List epics for a project with child story/task completion progress' })
  findProjectEpics(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId') projectId: string,
  ) {
    return this.agileService.findProjectEpics(user, projectId);
  }

  @Post('projects/:projectId/epics')
  @RequirePermissions('task.create')
  @ApiOperation({ summary: 'Create an Epic using the unified task engine' })
  createEpic(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId') projectId: string,
    @Body()
    dto: {
      title: string;
      description?: string;
      priority?: PriorityLevel;
      primaryAssigneeId?: string | null;
      startDate?: string | null;
      dueDate?: string | null;
    },
  ) {
    return this.agileService.createEpic(user, projectId, dto);
  }

  @Get('epics/:id')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get epic details and linked stories/tasks' })
  getEpic(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.agileService.getEpicDetail(user, id);
  }

  @Patch('epics/:id')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Update an epic' })
  updateEpic(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: Record<string, unknown>,
  ) {
    return this.tasksService.update(user, id, dto);
  }

  @Delete('epics/:id')
  @RequirePermissions('task.delete')
  @ApiOperation({ summary: 'Delete an epic (blocked if child stories/tasks remain linked)' })
  deleteEpic(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.agileService.deleteEpic(user, id);
  }
}
