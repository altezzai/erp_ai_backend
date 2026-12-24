import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { EmployeeGoalsService } from './employee-goals.service';

@ApiTags('Goals & KPIs')
@ApiBearerAuth()
@Controller('employee-goals')
export class EmployeeGoalsController {
  constructor(private readonly service: EmployeeGoalsService) {}

  @Get()
  @ApiOperation({ summary: 'List employee, team, or department goals and KPIs' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { employeeId?: string; departmentId?: string; status?: string },
  ) {
    return this.service.findAll(user, query);
  }

  @Post()
  @RequirePermissions('goals.manage')
  @ApiOperation({ summary: 'Create a measurable goal or KPI' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: any) {
    return this.service.create(user, dto);
  }

  @Post(':id/progress')
  @ApiOperation({ summary: 'Update goal current value and recalculate progress percentage' })
  updateProgress(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: { currentValue: number; status?: 'not_started' | 'in_progress' | 'at_risk' | 'completed' | 'cancelled' },
  ) {
    return this.service.updateProgress(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('goals.manage')
  @ApiOperation({ summary: 'Soft delete a goal' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }
}
