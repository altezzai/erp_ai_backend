import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CreateTeamDto, TeamMemberActionDto, UpdateTeamDto } from './dto/team.dto';
import { TeamsService } from './teams.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

@ApiTags('Teams')
@ApiBearerAuth()
@Controller('teams')
export class TeamsController {
  constructor(
    private readonly teamsService: TeamsService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  @Post()
  @RequirePermissions('teams:create')
  @ApiOperation({ summary: 'Create a team' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTeamDto) {
    return this.teamsService.create(user, dto);
  }

  @Get()
  @RequirePermissions('teams:view')
  @ApiOperation({ summary: 'List teams with search, department filter, and pagination' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto & { departmentId?: string; status?: string },
  ) {
    return this.teamsService.findAll(user.organizationId, query);
  }

  @Get('trash')
  @RequirePermissions('teams:delete')
  @ApiOperation({ summary: 'List soft-deleted teams in Trash' })
  findTrash(@CurrentUser() user: AuthenticatedUser) {
    return this.teamsService.findTrash(user.organizationId);
  }

  @Get(':id')
  @RequirePermissions('teams:view')
  @ApiOperation({ summary: 'Get team profile and member directory' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.teamsService.findOne(user.organizationId, id);
  }

  @Get(':id/activity')
  @RequirePermissions('teams:view')
  @ApiOperation({ summary: 'Get activity history for a team' })
  activity(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.activityLogsService.findAll(user.organizationId, {
      entityType: 'team',
      entityId: id,
      page: 1,
      limit: 30,
    });
  }

  @Patch(':id')
  @RequirePermissions('teams:edit')
  @ApiOperation({ summary: 'Update team details or team leader' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateTeamDto,
  ) {
    return this.teamsService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('teams:delete')
  @ApiOperation({ summary: 'Delete a team' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.teamsService.remove(user, id);
  }

  @Post(':id/restore')
  @RequirePermissions('teams:delete')
  @ApiOperation({ summary: 'Restore a soft-deleted team from Trash' })
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.teamsService.restore(user, id);
  }

  @Delete(':id/permanent')
  @RequirePermissions('teams:delete')
  @ApiOperation({ summary: 'Permanently delete a team' })
  permanentDelete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.teamsService.permanentDelete(user, id);
  }

  @Post(':id/members')
  @RequirePermissions('teams:assign')
  @ApiOperation({ summary: 'Add a member to a team' })
  addMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: TeamMemberActionDto,
  ) {
    return this.teamsService.addMember(user, id, dto);
  }

  @Delete(':id/members/:employeeId')
  @RequirePermissions('teams:assign')
  @ApiOperation({ summary: 'Remove a member from a team' })
  removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('employeeId') employeeId: string,
  ) {
    return this.teamsService.removeMember(user, id, employeeId);
  }

  @Post(':id/transfer')
  @RequirePermissions('teams:assign')
  @ApiOperation({ summary: 'Transfer a member to another team' })
  transferMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: TeamMemberActionDto,
  ) {
    return this.teamsService.transferMember(user, id, dto);
  }
}
