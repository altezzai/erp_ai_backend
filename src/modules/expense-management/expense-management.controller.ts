import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { ExpenseManagementService } from './expense-management.service';

@ApiTags('Finance & Expenses')
@ApiBearerAuth()
@Controller('expenses')
export class ExpenseManagementController {
  constructor(private readonly service: ExpenseManagementService) {}

  @Get('categories')
  listCategories(@CurrentUser() user: RequestUser) {
    return this.service.listCategories(user);
  }

  @Get('summary')
  @RequirePermissions('finance.view')
  summary(@CurrentUser() user: RequestUser) {
    return this.service.getSummary(user);
  }

  @Get('projects/:projectId/cost')
  @RequirePermissions('finance.view')
  projectCost(@CurrentUser() user: RequestUser, @Param('projectId') projectId: string) {
    return this.service.getProjectCostSummary(user, projectId);
  }

  @Post('cost-rates')
  @RequirePermissions('finance.manage')
  setCostRate(@CurrentUser() user: RequestUser, @Body() dto: any) {
    return this.service.setEmployeeCostRate(user, dto);
  }

  @Get()
  list(
    @CurrentUser() user: RequestUser,
    @Query('status') status?: string,
    @Query('projectId') projectId?: string,
    @Query('mineOnly') mineOnly?: string,
  ) {
    return this.service.listExpenses(user, { status, projectId, mineOnly: mineOnly === 'true' });
  }

  @Post()
  create(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createExpense(user, dto);
  }

  @Patch(':id/approve')
  @RequirePermissions('finance.manage')
  approve(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: { reviewNote?: string }) {
    return this.service.reviewExpense(user, id, 'approved', dto?.reviewNote);
  }

  @Patch(':id/reject')
  @RequirePermissions('finance.manage')
  reject(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: { reviewNote?: string }) {
    return this.service.reviewExpense(user, id, 'rejected', dto?.reviewNote);
  }
}
