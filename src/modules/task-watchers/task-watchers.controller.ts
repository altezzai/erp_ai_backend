import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { TaskWatchersService } from './task-watchers.service';

@ApiTags('Task Watchers')
@ApiBearerAuth()
@Controller('tasks/:taskId/watchers')
export class TaskWatchersController {
  constructor(private readonly service: TaskWatchersService) {}

  @Get()
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'List watchers for a task' })
  list(@CurrentUser() user: AuthenticatedUser, @Param('taskId') taskId: string) {
    return this.service.list(user, taskId);
  }

  @Post()
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Watch a task (or add another organization user as watcher)' })
  add(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body('userId') userId?: string,
  ) {
    return this.service.addWatcher(user, taskId, userId);
  }

  @Delete('me')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Stop watching a task' })
  unwatch(@CurrentUser() user: AuthenticatedUser, @Param('taskId') taskId: string) {
    return this.service.removeSelf(user, taskId);
  }

  @Delete(':userId')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Remove a specific watcher from a task' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Param('userId') userId: string,
  ) {
    return this.service.removeWatcher(user, taskId, userId);
  }
}
