import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { TaskLabelsService } from './task-labels.service';

@ApiTags('Task Labels')
@ApiBearerAuth()
@Controller('task-labels')
export class TaskLabelsController {
  constructor(private readonly service: TaskLabelsService) {}

  @Get()
  @ApiOperation({ summary: 'List organization task labels' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findAll(user.organizationId);
  }

  @Post()
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Create a task label' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: { name: string; color?: string }) {
    return this.service.create(user, dto);
  }

  @Delete(':id')
  @RequirePermissions('task.delete')
  @ApiOperation({ summary: 'Delete a task label' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }
}
