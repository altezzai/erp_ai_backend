import { Controller, Get, Header, Res } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ManagementDashboardService } from './management-dashboard.service';

@ApiTags('Management Analytics Dashboard')
@ApiBearerAuth()
@Controller('management-dashboard')
export class ManagementDashboardController {
  constructor(private readonly service: ManagementDashboardService) {}

  @Get('overview')
  @RequirePermissions('employee.intelligence.view')
  @ApiOperation({ summary: 'Get executive management analytics summary cards and operational metrics' })
  overview(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getOverview(user);
  }

  @Get('employee-analytics')
  @RequirePermissions('employee.performance.view')
  @ApiOperation({ summary: 'Get organization-wide employee performance and workload analytics' })
  employeeAnalytics(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getEmployeeAnalytics(user);
  }

  @Get('department-analytics')
  @RequirePermissions('workload.view')
  @ApiOperation({ summary: 'Get department workload and efficiency analytics' })
  departmentAnalytics(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getDepartmentAnalytics(user);
  }

  @Get('export/csv')
  @RequirePermissions('analytics.export')
  @Header('Content-Type', 'text/csv')
  @ApiOperation({ summary: 'Export management analytics report as CSV' })
  async exportCsv(@CurrentUser() user: AuthenticatedUser, @Res() res: Response) {
    const csv = await this.service.exportOverviewCsv(user);
    res.setHeader('Content-Disposition', 'attachment; filename="management-analytics.csv"');
    res.send(csv);
  }
}
