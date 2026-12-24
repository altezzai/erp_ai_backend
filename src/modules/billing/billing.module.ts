import { Module } from '@nestjs/common';
import { SequelizeModule } from '@nestjs/sequelize';
import { CreditNote, Invoice, InvoiceItem, InvoicePayment } from './models/billing.model';
import { AuditGovernanceModule } from '../audit-governance/audit-governance.module';
import { BillingService } from './billing.service';
import { BillingController } from './billing.controller';

@Module({
  imports: [SequelizeModule.forFeature([Invoice, InvoiceItem, InvoicePayment, CreditNote]), AuditGovernanceModule],
  controllers: [BillingController],
  providers: [BillingService],
  exports: [BillingService],
})
export class BillingModule {}
