import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { TaskCommentsService } from './task-comments.service';

@ApiTags('Task Comments')
@ApiBearerAuth()
@Controller()
export class TaskCommentsController {
  constructor(private readonly service: TaskCommentsService) {}

  @Post('tasks/:taskId/comments')
  @RequirePermissions('task.manage_comments')
  @ApiOperation({ summary: 'Add a comment or reply to a task' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body() dto: { body: string; parentCommentId?: string | null; mentionedUserIds?: string[] },
  ) {
    return this.service.create(user, taskId, dto);
  }

  @Get('tasks/:taskId/comments')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'List task comments, replies, and reactions' })
  findForTask(@CurrentUser() user: AuthenticatedUser, @Param('taskId') taskId: string) {
    return this.service.findForTask(user, taskId);
  }

  @Patch('comments/:id')
  @RequirePermissions('task.manage_comments')
  @ApiOperation({ summary: 'Edit a comment' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('body') body: string,
  ) {
    return this.service.update(user, id, body);
  }

  @Delete('comments/:id')
  @RequirePermissions('task.manage_comments')
  @ApiOperation({ summary: 'Soft delete a comment' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }

  @Post('comments/:id/reactions')
  @RequirePermissions('task.manage_comments')
  @ApiOperation({ summary: 'Toggle an emoji reaction on a comment' })
  toggleReaction(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('emoji') emoji: string,
  ) {
    return this.service.toggleReaction(user, id, emoji);
  }
}
