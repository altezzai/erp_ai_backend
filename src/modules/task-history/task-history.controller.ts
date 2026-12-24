import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { TaskHistoryService } from './task-history.service';

@ApiTags('Task History')
@ApiBearerAuth()
@Controller('tasks/:taskId/history')
export class TaskHistoryController {
  constructor(private readonly taskHistoryService: TaskHistoryService) {}

  @Get()
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get chronological change history for a task' })
  findForTask(@CurrentUser() user: AuthenticatedUser, @Param('taskId') taskId: string) {
    return this.taskHistoryService.findForTask(user.organizationId, taskId);
  }
}
