import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { BacklogsService } from './backlogs.service';

@ApiTags('Product Backlog')
@ApiBearerAuth()
@Controller('boards/:boardId/backlog')
export class BacklogsController {
  constructor(private readonly service: BacklogsService) {}

  @Get()
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get prioritized product backlog for a board' })
  getBacklog(
    @CurrentUser() user: AuthenticatedUser,
    @Param('boardId') boardId: string,
    @Query('search') search?: string,
  ) {
    return this.service.getBoardBacklog(user, boardId, search);
  }

  @Post('tasks')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Add a task to board backlog' })
  addTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('boardId') boardId: string,
    @Body('taskId') taskId: string,
  ) {
    return this.service.addTaskToBacklog(user, boardId, taskId);
  }

  @Patch('reorder')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Concurrency-safe transactional backlog ranking reorder' })
  reorder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('boardId') boardId: string,
    @Body('orderedTaskIds') orderedTaskIds: string[],
  ) {
    return this.service.reorder(user, boardId, orderedTaskIds ?? []);
  }

  @Delete('tasks/:taskId')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Remove task from backlog ranking' })
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('boardId') boardId: string,
    @Param('taskId') taskId: string,
  ) {
    return this.service.removeFromBacklog(user, boardId, taskId);
  }
}
