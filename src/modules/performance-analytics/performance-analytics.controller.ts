import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { PerformanceAnalyticsService } from './performance-analytics.service';

@ApiTags('Performance & Employee Intelligence')
@ApiBearerAuth()
@Controller()
export class PerformanceAnalyticsController {
  constructor(private readonly service: PerformanceAnalyticsService) {}

  @Get('employees/:id/intelligence')
  @RequirePermissions('employee.intelligence.view')
  @ApiOperation({ summary: 'Get unified employee intelligence profile (work, performance, attendance, goals, insights)' })
  getEmployeeIntelligence(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.getEmployeeIntelligence(user, id);
  }

  @Get('performance/overview')
  @RequirePermissions('employee.performance.view')
  @ApiOperation({ summary: 'Get transparent organization performance analytics overview' })
  getOverview(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getOrganizationOverview(user);
  }

  @Get('performance/employees/:id')
  @RequirePermissions('employee.performance.view')
  @ApiOperation({ summary: 'Get explainable performance score and insights for an employee' })
  getEmployeePerformance(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.getEmployeeIntelligence(user, id);
  }
}
