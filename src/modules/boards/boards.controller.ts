import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import {
  CreateBoardDto,
  MoveBoardTaskDto,
  UpdateBoardColumnsDto,
  UpdateBoardDto,
} from './dto/board.dto';
import { BoardsService } from './boards.service';

@ApiTags('Boards (Kanban & Scrum)')
@ApiBearerAuth()
@Controller('boards')
export class BoardsController {
  constructor(private readonly boardsService: BoardsService) {}

  @Post()
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Create a Kanban or Scrum board with default columns' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateBoardDto) {
    return this.boardsService.create(user, dto);
  }

  @Get()
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'List Kanban and Scrum boards' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { projectId?: string; boardType?: string; includeArchived?: string },
  ) {
    return this.boardsService.findAll(user, query);
  }

  @Get(':id')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Get board details, columns, and members' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.boardsService.verifyBoardAccess(user, id);
  }

  @Patch(':id')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Update board settings, filter config, or card layout' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateBoardDto,
  ) {
    return this.boardsService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('project.delete')
  @ApiOperation({ summary: 'Soft delete a board' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.boardsService.remove(user, id);
  }

  @Post(':id/archive')
  @RequirePermissions('project.archive')
  @ApiOperation({ summary: 'Archive a board' })
  archive(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.boardsService.archive(user, id);
  }

  @Post(':id/restore')
  @RequirePermissions('project.archive')
  @ApiOperation({ summary: 'Restore an archived board' })
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.boardsService.restore(user, id);
  }

  @Get(':id/tasks')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Get board columns populated with filtered tasks and WIP indicators' })
  getTasks(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query()
    query: {
      sprintId?: string;
      assigneeId?: string;
      priority?: string;
      taskTypeId?: string;
      epicId?: string;
      search?: string;
    },
  ) {
    return this.boardsService.getBoardTasks(user, id, query);
  }

  @Patch(':id/columns')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Configure, reorder, and set WIP limits on board columns' })
  updateColumns(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateBoardColumnsDto,
  ) {
    return this.boardsService.updateColumns(user, id, dto);
  }

  @Post(':id/move-task')
  @RequirePermissions('task.change_status')
  @ApiOperation({ summary: 'Move a task across columns or reorder with workflow validation and WebSocket sync' })
  moveTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: MoveBoardTaskDto,
  ) {
    return this.boardsService.moveTask(user, id, dto);
  }

  @Post(':id/members')
  @RequirePermissions('project.manage_members')
  @ApiOperation({ summary: 'Add a member to a board' })
  addMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: { userId: string; role?: 'admin' | 'editor' | 'viewer' },
  ) {
    return this.boardsService.addMember(user, id, dto.userId, dto.role);
  }
}
