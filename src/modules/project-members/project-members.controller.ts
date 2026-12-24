import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { AddProjectMemberDto, UpdateProjectMemberRoleDto } from './dto/project-member.dto';
import { ProjectMembersService } from './project-members.service';

@ApiTags('Project Members')
@ApiBearerAuth()
@Controller('projects/:projectId/members')
export class ProjectMembersController {
  constructor(private readonly service: ProjectMembersService) {}

  @Get()
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'List project members with live task workload' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId') projectId: string,
    @Query('search') search?: string,
  ) {
    return this.service.findAll(user, projectId, search);
  }

  @Post()
  @RequirePermissions('project.manage_members')
  @ApiOperation({ summary: 'Add an active employee or an entire team to a project' })
  addMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId') projectId: string,
    @Body() dto: AddProjectMemberDto,
  ) {
    return this.service.addMember(user, projectId, dto);
  }

  @Patch(':memberId')
  @RequirePermissions('project.manage_members')
  @ApiOperation({ summary: 'Change a member project role' })
  updateRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId') projectId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateProjectMemberRoleDto,
  ) {
    return this.service.updateRole(user, projectId, memberId, dto.projectRole);
  }

  @Delete(':memberId')
  @RequirePermissions('project.manage_members')
  @ApiOperation({ summary: 'Remove a member from a project' })
  removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId') projectId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.service.removeMember(user, projectId, memberId);
  }
}
