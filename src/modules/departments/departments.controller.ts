import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import {
  CreateDepartmentDto,
  DepartmentEmployeeActionDto,
  UpdateDepartmentDto,
} from './dto/department.dto';
import { DepartmentsService } from './departments.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

@ApiTags('Departments')
@ApiBearerAuth()
@Controller('departments')
export class DepartmentsController {
  constructor(
    private readonly departmentsService: DepartmentsService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  @Post()
  @RequirePermissions('departments:create')
  @ApiOperation({ summary: 'Create a department' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDepartmentDto) {
    return this.departmentsService.create(user, dto);
  }

  @Get()
  @RequirePermissions('departments:view')
  @ApiOperation({ summary: 'List departments with search, filter, sort, and pagination' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: PaginationQueryDto & { status?: string; parentDepartmentId?: string },
  ) {
    return this.departmentsService.findAll(user.organizationId, query);
  }

  @Get('trash')
  @RequirePermissions('departments:delete')
  @ApiOperation({ summary: 'List soft-deleted departments in Trash' })
  findTrash(@CurrentUser() user: AuthenticatedUser) {
    return this.departmentsService.findTrash(user.organizationId);
  }

  @Get('hierarchy')
  @RequirePermissions('departments:view')
  @ApiOperation({ summary: 'Get department hierarchy tree' })
  hierarchy(@CurrentUser() user: AuthenticatedUser) {
    return this.departmentsService.getHierarchy(user.organizationId);
  }

  @Get(':id')
  @RequirePermissions('departments:view')
  @ApiOperation({ summary: 'Get department details and employee list' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.departmentsService.findOne(user.organizationId, id);
  }

  @Get(':id/activity')
  @RequirePermissions('departments:view')
  @ApiOperation({ summary: 'Get activity history for a department' })
  activity(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.activityLogsService.findAll(user.organizationId, {
      entityType: 'department',
      entityId: id,
      page: 1,
      limit: 30,
    });
  }

  @Patch(':id')
  @RequirePermissions('departments:edit')
  @ApiOperation({ summary: 'Update department details or department head' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateDepartmentDto,
  ) {
    return this.departmentsService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('departments:delete')
  @ApiOperation({ summary: 'Delete department with dependency validation' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.departmentsService.remove(user, id);
  }

  @Post(':id/restore')
  @RequirePermissions('departments:delete')
  @ApiOperation({ summary: 'Restore a soft-deleted department from Trash' })
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.departmentsService.restore(user, id);
  }

  @Delete(':id/permanent')
  @RequirePermissions('departments:delete')
  @ApiOperation({ summary: 'Permanently delete a department' })
  permanentDelete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.departmentsService.permanentDelete(user, id);
  }

  @Post(':id/employees')
  @RequirePermissions('departments:assign')
  @ApiOperation({ summary: 'Add an employee to a department' })
  addEmployee(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: DepartmentEmployeeActionDto,
  ) {
    return this.departmentsService.addEmployee(user, id, dto.employeeId);
  }

  @Delete(':id/employees/:employeeId')
  @RequirePermissions('departments:assign')
  @ApiOperation({ summary: 'Remove an employee from a department' })
  removeEmployee(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('employeeId') employeeId: string,
  ) {
    return this.departmentsService.removeEmployee(user, id, employeeId);
  }

  @Post(':id/transfer')
  @RequirePermissions('departments:assign')
  @ApiOperation({ summary: 'Transfer an employee to another department' })
  transferEmployee(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: DepartmentEmployeeActionDto,
  ) {
    return this.departmentsService.transferEmployee(user, id, dto);
  }
}
