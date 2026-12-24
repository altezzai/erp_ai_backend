import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CreateRoleDto } from './dto/create-role.dto';
import { UpdateRoleDto } from './dto/update-role.dto';
import {
  AssignUserRoleDto,
  UpdateRolePermissionsDto,
} from './dto/update-role-permissions.dto';
import { RolesService } from './roles.service';

@ApiTags('Roles & Permissions')
@ApiBearerAuth()
@Controller('roles')
export class RolesController {
  constructor(private readonly rolesService: RolesService) {}

  @Post()
  @RequirePermissions('roles:create')
  @ApiOperation({ summary: 'Create a custom role' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRoleDto) {
    return this.rolesService.create(user, dto);
  }

  @Get()
  @RequirePermissions('roles:view')
  @ApiOperation({ summary: 'List all organization roles with permission and member counts' })
  findAll(@CurrentUser() user: AuthenticatedUser, @Query('search') search?: string) {
    return this.rolesService.findAll(user.organizationId, search);
  }

  @Get(':id')
  @RequirePermissions('roles:view')
  @ApiOperation({ summary: 'Get role details, permissions, and assigned members' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.rolesService.findOne(user.organizationId, id);
  }

  @Patch(':id')
  @RequirePermissions('roles:edit')
  @ApiOperation({ summary: 'Update a role' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
  ) {
    return this.rolesService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('roles:delete')
  @ApiOperation({ summary: 'Delete a custom role' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.rolesService.remove(user, id);
  }

  @Get(':id/permissions')
  @RequirePermissions('permissions:view')
  @ApiOperation({ summary: 'Get permissions assigned to a role' })
  getPermissions(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.rolesService.getPermissions(user.organizationId, id);
  }

  @Put(':id/permissions')
  @RequirePermissions('permissions:assign')
  @ApiOperation({ summary: 'Replace permissions assigned to a role' })
  updatePermissions(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateRolePermissionsDto,
  ) {
    return this.rolesService.updatePermissions(user, id, dto.permissionIds);
  }

  @Post(':id/members')
  @RequirePermissions('roles:assign')
  @ApiOperation({ summary: 'Assign a user to a role' })
  assignMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: AssignUserRoleDto,
  ) {
    return this.rolesService.assignUserToRole(user, id, dto.userId);
  }

  @Delete(':id/members/:userId')
  @RequirePermissions('roles:assign')
  @ApiOperation({ summary: 'Remove a user from a role' })
  removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('userId') userId: string,
  ) {
    return this.rolesService.removeUserFromRole(user, id, userId);
  }
}
