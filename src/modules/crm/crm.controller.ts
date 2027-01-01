import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { CrmService } from './crm.service';

@ApiTags('CRM & Customers')
@ApiBearerAuth()
@Controller()
export class CrmController {
  constructor(private readonly service: CrmService) {}

  @Get('crm/dashboard')
  @RequirePermissions('crm.view')
  dashboard(@CurrentUser() user: RequestUser) {
    return this.service.getDashboard(user);
  }

  @Get('crm/leads')
  @RequirePermissions('crm.view')
  listLeads(@CurrentUser() user: RequestUser, @Query('status') status?: string) {
    return this.service.listLeads(user, status);
  }

  @Post('crm/leads')
  @RequirePermissions('crm.manage')
  createLead(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createLead(user, dto);
  }

  @Patch('crm/leads/:id')
  @RequirePermissions('crm.manage')
  updateLead(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.service.updateLead(user, id, dto);
  }

  @Get('crm/opportunities')
  @RequirePermissions('crm.view')
  listOpportunities(@CurrentUser() user: RequestUser) {
    return this.service.listOpportunities(user);
  }

  @Post('crm/opportunities')
  @RequirePermissions('crm.manage')
  createOpportunity(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createOpportunity(user, dto);
  }

  @Patch('crm/opportunities/:id/stage')
  @RequirePermissions('crm.manage')
  updateStage(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: { stage: any }) {
    return this.service.updateOpportunityStage(user, id, dto.stage);
  }

  @Post('crm/opportunities/:id/convert-project')
  @RequirePermissions('crm.manage')
  convertToProject(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: { projectName?: string; projectKey?: string },
  ) {
    return this.service.convertWonOpportunityToProject(user, id, dto);
  }

  @Get('customers')
  @RequirePermissions('crm.view')
  listCustomers(@CurrentUser() user: RequestUser) {
    return this.service.listCustomers(user);
  }

  @Post('customers')
  @RequirePermissions('crm.manage')
  createCustomer(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createCustomer(user, dto);
  }

  @Get('customers/trash')
  trashCustomers(@CurrentUser() user: RequestUser) {
    return this.service.findTrashCustomers(user);
  }

  @Get('customers/:id')
  @RequirePermissions('crm.view')
  getCustomer(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getCustomer(user, id);
  }

  @Patch('customers/:id')
  @RequirePermissions('crm.manage')
  updateCustomer(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.service.updateCustomer(user, id, dto);
  }

  @Delete('customers/:id')
  deleteCustomer(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.deleteCustomer(user, id);
  }

  @Post('customers/:id/restore')
  restoreCustomer(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.restoreCustomer(user, id);
  }

  @Delete('customers/:id/permanent')
  permanentDeleteCustomer(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.permanentDeleteCustomer(user, id);
  }
}
