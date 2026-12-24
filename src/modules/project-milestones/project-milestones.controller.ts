import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CreateMilestoneDto, UpdateMilestoneDto } from './dto/milestone.dto';
import { ProjectMilestonesService } from './project-milestones.service';

@ApiTags('Project Milestones')
@ApiBearerAuth()
@Controller()
export class ProjectMilestonesController {
  constructor(private readonly service: ProjectMilestonesService) {}

  @Post('projects/:projectId/milestones')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Create a project milestone' })
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId') projectId: string,
    @Body() dto: CreateMilestoneDto,
  ) {
    return this.service.create(user, projectId, dto);
  }

  @Get('projects/:projectId/milestones')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'List milestones for a project with completion progress' })
  findForProject(@CurrentUser() user: AuthenticatedUser, @Param('projectId') projectId: string) {
    return this.service.findForProject(user, projectId);
  }

  @Patch('milestones/:id')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Update a milestone' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateMilestoneDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete('milestones/:id')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Delete a milestone' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }
}
