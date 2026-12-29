import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import {
  BulkTaskActionDto,
  CreateChecklistItemDto,
  CreateTaskDependencyDto,
  CreateTaskDto,
  UpdateChecklistItemDto,
  UpdateTaskAssigneesDto,
  UpdateTaskDto,
  UpdateTaskStatusDto,
} from './dto/task.dto';
import { SendTaskReminderDto } from './dto/task-reminder.dto';
import { TaskRemindersService } from './task-reminders.service';
import { TasksService } from './tasks.service';

@ApiTags('Tasks')
@ApiBearerAuth()
@Controller()
export class TasksController {
  constructor(
    private readonly tasksService: TasksService,
    private readonly taskRemindersService: TaskRemindersService,
  ) {}

  @Post('tasks')
  @RequirePermissions('task.create')
  @ApiOperation({ summary: 'Create a task with concurrency-safe project key numbering' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTaskDto) {
    return this.tasksService.create(user, dto);
  }

  @Get('tasks')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Search, filter, sort, and paginate tasks' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query()
    query: PaginationQueryDto & {
      projectId?: string;
      statusId?: string;
      priority?: string;
      taskTypeId?: string;
      assigneeId?: string;
      reporterId?: string;
      milestoneId?: string;
      labelId?: string;
      dueFilter?: 'overdue' | 'today' | 'upcoming';
      onlyRoot?: string;
    },
  ) {
    return this.tasksService.findAll(user, query);
  }

  @Post('tasks/bulk')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Bulk update status, priority, or assignees on multiple tasks' })
  bulkUpdate(@CurrentUser() user: AuthenticatedUser, @Body() dto: BulkTaskActionDto) {
    return this.tasksService.bulkUpdate(user, dto);
  }

  @Get('tasks/trash')
  @RequirePermissions('task.delete')
  @ApiOperation({ summary: 'List soft-deleted tasks in Trash' })
  findTrash(@CurrentUser() user: AuthenticatedUser) {
    return this.tasksService.findTrash(user);
  }

  @Get('tasks/:id')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get complete task details including subtasks, checklists, and links' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.findOne(user, id);
  }

  @Patch('tasks/:id')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Update task details' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(user, id, dto);
  }

  @Delete('tasks/:id')
  @RequirePermissions('task.delete')
  @ApiOperation({ summary: 'Soft delete a task' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.remove(user, id);
  }

  @Post('tasks/:id/restore')
  @RequirePermissions('task.delete')
  @ApiOperation({ summary: 'Restore a soft-deleted task from Trash' })
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.restore(user, id);
  }

  @Delete('tasks/:id/permanent')
  @RequirePermissions('task.delete')
  @ApiOperation({ summary: 'Permanently delete a task and its dependent records' })
  permanentDelete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.permanentDelete(user, id);
  }

  @Post('tasks/:id/clone')
  @RequirePermissions('task.create')
  @ApiOperation({ summary: 'Clone an existing task' })
  clone(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.clone(user, id);
  }

  @Patch('tasks/:id/status')
  @RequirePermissions('task.change_status')
  @ApiOperation({ summary: 'Change task status' })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskStatusDto,
  ) {
    return this.tasksService.updateStatus(user, id, dto.statusId);
  }

  @Put('tasks/:id/assignees')
  @RequirePermissions('task.assign')
  @ApiOperation({ summary: 'Assign or reassign employees to a task' })
  updateAssignees(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskAssigneesDto,
  ) {
    return this.tasksService.updateAssignees(user, id, dto);
  }

  // --- Subtasks ---
  @Post('tasks/:id/subtasks')
  @RequirePermissions('task.create')
  @ApiOperation({ summary: 'Create a subtask under a parent task' })
  createSubtask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: Partial<CreateTaskDto> & { title: string },
  ) {
    return this.tasksService.createSubtask(user, id, dto);
  }

  @Get('tasks/:id/subtasks')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'List subtasks for a parent task' })
  findSubtasks(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.findSubtasks(user, id);
  }

  @Patch('subtasks/:id')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Update a subtask' })
  updateSubtask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTaskDto,
  ) {
    return this.tasksService.update(user, id, dto);
  }

  @Delete('subtasks/:id')
  @RequirePermissions('task.delete')
  @ApiOperation({ summary: 'Delete a subtask' })
  deleteSubtask(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.remove(user, id);
  }

  // --- Checklists ---
  @Post('tasks/:id/checklist-items')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Add a checklist item to a task' })
  addChecklistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateChecklistItemDto,
  ) {
    return this.tasksService.addChecklistItem(user, id, dto);
  }

  @Patch('checklist-items/:itemId')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Toggle, edit, or reorder a checklist item' })
  updateChecklistItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateChecklistItemDto,
  ) {
    return this.tasksService.updateChecklistItem(user, itemId, dto);
  }

  @Delete('checklist-items/:itemId')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Delete a checklist item' })
  deleteChecklistItem(@CurrentUser() user: AuthenticatedUser, @Param('itemId') itemId: string) {
    return this.tasksService.deleteChecklistItem(user, itemId);
  }

  // --- Dependencies ---
  @Get('tasks/:id/dependencies')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get task dependencies and blocked indicator' })
  getDependencies(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.tasksService.getDependencies(user, id);
  }

  @Post('tasks/:id/dependencies')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Link a related or blocking task' })
  addDependency(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateTaskDependencyDto,
  ) {
    return this.tasksService.addDependency(user, id, dto);
  }

  @Delete('dependencies/:dependencyId')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Remove a task dependency link' })
  removeDependency(
    @CurrentUser() user: AuthenticatedUser,
    @Param('dependencyId') dependencyId: string,
  ) {
    return this.tasksService.removeDependency(user, dependencyId);
  }

  // --- Reminders ---
  @Post('tasks/:id/remind')
  @RequirePermissions('task.assign')
  @ApiOperation({ summary: 'Send a manual email and in-app reminder to task assignees' })
  sendReminder(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SendTaskReminderDto,
  ) {
    return this.taskRemindersService.sendManualReminder(user, id, dto);
  }

  @Get('tasks/:id/reminders')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'List manual and automatic reminder history for a task' })
  listReminders(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.taskRemindersService.listReminders(user, id);
  }
}
