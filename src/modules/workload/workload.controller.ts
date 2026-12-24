import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { WorkloadService } from './workload.service';

@ApiTags('Workload Management')
@ApiBearerAuth()
@Controller('workload')
export class WorkloadController {
  constructor(private readonly service: WorkloadService) {}

  @Get('overview')
  @RequirePermissions('workload.view')
  @ApiOperation({ summary: 'Get organization workload summary, overloaded, and available staff' })
  overview(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getOverview(user);
  }

  @Get('employees')
  @RequirePermissions('workload.view')
  @ApiOperation({ summary: 'Get employee-level workload metrics and utilization' })
  employees(
    @CurrentUser() user: AuthenticatedUser,
    @Query('departmentId') departmentId?: string,
  ) {
    return this.service.getEmployeeWorkloads(user, departmentId);
  }

  @Get('departments')
  @RequirePermissions('workload.view')
  @ApiOperation({ summary: 'Get department-level workload distribution' })
  departments(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getDepartmentWorkloads(user);
  }

  @Post('reassignment-preview')
  @RequirePermissions('workload.manage')
  @ApiOperation({ summary: 'Preview before/after workload impact prior to manager-approved reassignment' })
  preview(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: { taskId: string; fromEmployeeId: string; toEmployeeId: string },
  ) {
    return this.service.previewReassignment(user, dto);
  }
}
