import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CompleteSprintDto, CreateSprintDto, UpdateSprintDto } from './dto/sprint.dto';
import { SprintsService } from './sprints.service';

@ApiTags('Sprints')
@ApiBearerAuth()
@Controller('sprints')
export class SprintsController {
  constructor(private readonly service: SprintsService) {}

  @Post()
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Create a future sprint on a Scrum board' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSprintDto) {
    return this.service.create(user, dto);
  }

  @Get()
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'List sprints with progress and story point totals' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { boardId?: string; projectId?: string; status?: string },
  ) {
    return this.service.findAll(user, query);
  }

  @Get(':id')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Get sprint details and allocated tasks' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.findOne(user, id);
  }

  @Patch(':id')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Update sprint name, goal, or dates' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateSprintDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Delete an empty future sprint' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }

  @Post(':id/tasks')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Add a task to a sprint' })
  addTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('taskId') taskId: string,
  ) {
    return this.service.addTask(user, id, taskId);
  }

  @Delete(':id/tasks/:taskId')
  @RequirePermissions('task.update')
  @ApiOperation({ summary: 'Remove a task from a sprint' })
  removeTask(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('taskId') taskId: string,
  ) {
    return this.service.removeTask(user, id, taskId);
  }

  @Post(':id/start')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Start a future sprint (enforces single active sprint rule)' })
  start(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: { startDate?: string; endDate?: string; goal?: string },
  ) {
    return this.service.start(user, id, dto);
  }

  @Post(':id/complete')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Complete an active sprint and handle incomplete tasks explicitly' })
  complete(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CompleteSprintDto,
  ) {
    return this.service.complete(user, id, dto);
  }

  @Post(':id/cancel')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Cancel a sprint' })
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.cancel(user, id);
  }

  @Get(':id/report')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Get completed/incomplete task breakdown for a sprint' })
  report(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.getReport(user, id);
  }
}
