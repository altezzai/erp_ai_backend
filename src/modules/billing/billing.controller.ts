import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { BillingService } from './billing.service';

@ApiTags('Billing & Invoicing')
@ApiBearerAuth()
@Controller()
export class BillingController {
  constructor(private readonly service: BillingService) {}

  @Get('billing/dashboard')
  @RequirePermissions('finance.view')
  dashboard(@CurrentUser() user: RequestUser) {
    return this.service.getDashboard(user);
  }

  @Get('invoices')
  @RequirePermissions('finance.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.listInvoices(user);
  }

  @Post('invoices')
  @RequirePermissions('finance.manage')
  create(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createInvoice(user, dto);
  }

  @Get('invoices/trash')
  @RequirePermissions('finance.manage')
  trash(@CurrentUser() user: RequestUser) {
    return this.service.findTrashInvoices(user);
  }

  @Get('invoices/:id')
  @RequirePermissions('finance.view')
  getOne(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getInvoice(user, id);
  }

  @Patch('invoices/:id')
  @RequirePermissions('finance.manage')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.service.updateInvoice(user, id, dto);
  }

  @Delete('invoices/:id')
  @RequirePermissions('finance.manage')
  remove(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.deleteInvoice(user, id);
  }

  @Post('invoices/:id/restore')
  @RequirePermissions('finance.manage')
  restore(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.restoreInvoice(user, id);
  }

  @Delete('invoices/:id/permanent')
  @RequirePermissions('finance.manage')
  permanentDelete(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.permanentDeleteInvoice(user, id);
  }

  @Post('invoices/:id/payments')
  @RequirePermissions('finance.manage')
  recordPayment(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: any) {
    return this.service.recordPayment(user, id, dto);
  }

  @Post('invoices/:id/credit-notes')
  @RequirePermissions('finance.manage')
  issueCreditNote(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: { amount: number; reason: string }) {
    return this.service.issueCreditNote(user, id, dto);
  }
}
