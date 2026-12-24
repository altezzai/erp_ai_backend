import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { DashboardService } from './dashboard.service';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('admin')
  @RequirePermissions('dashboard:view')
  @ApiOperation({ summary: 'Organization Admin dashboard metrics and activity' })
  getAdmin(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getAdminDashboard(user.organizationId);
  }

  @Get('hr')
  @RequirePermissions('dashboard:view')
  @ApiOperation({ summary: 'HR dashboard metrics, new joiners, and pending invitations' })
  getHr(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getHrDashboard(user.organizationId);
  }

  @Get('employee')
  @RequirePermissions('dashboard:view')
  @ApiOperation({ summary: 'Employee personal workspace dashboard' })
  getEmployee(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getEmployeeDashboard(user);
  }
}
