import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { WorkflowsService } from './workflows.service';

@ApiTags('Workflows')
@ApiBearerAuth()
@Controller()
export class WorkflowsController {
  constructor(private readonly service: WorkflowsService) {}

  @Post('workflows')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Create a configurable workflow' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: { name: string; description?: string; isDefault?: boolean },
  ) {
    return this.service.create(user, dto);
  }

  @Get('workflows')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'List organization workflows and transitions' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findAll(user.organizationId);
  }

  @Get('workflows/:id')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Get workflow details and transitions' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.findOne(user.organizationId, id);
  }

  @Patch('workflows/:id')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Update workflow metadata or status' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: { name?: string; description?: string; status?: 'active' | 'inactive' },
  ) {
    return this.service.update(user, id, dto);
  }

  @Post('workflows/:id/transitions')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Define an allowed status transition with optional role/comment rules' })
  addTransition(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    dto: {
      name: string;
      fromStatusId: string;
      toStatusId: string;
      allowedRoleSlugs?: string[];
      requiredPermission?: string | null;
      requireComment?: boolean;
      requireApproval?: boolean;
    },
  ) {
    return this.service.addTransition(user, id, dto);
  }

  @Post('workflows/:id/assign')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Assign a workflow to a project (and optionally a specific task type)' })
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: { projectId: string; taskTypeId?: string | null },
  ) {
    return this.service.assignToProject(user, id, dto.projectId, dto.taskTypeId);
  }

  @Post('tasks/:taskId/transitions')
  @RequirePermissions('task.change_status')
  @ApiOperation({ summary: 'Execute a workflow-validated task status transition' })
  executeTransition(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @Body() dto: { toStatusId: string; comment?: string },
  ) {
    return this.service.executeTaskTransition(user, taskId, dto.toStatusId, dto.comment);
  }
}
