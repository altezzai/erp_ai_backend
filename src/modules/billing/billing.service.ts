import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { CreditNote, Invoice, InvoiceItem, InvoicePayment } from './models/billing.model';
import { Customer } from '../crm/models/crm.model';
import { Project } from '../projects/models/project.model';
import { AuditGovernanceService } from '../audit-governance/audit-governance.service';
import { RequestUser } from '../../common/interfaces/request-user.interface';

const roundMoney = (v: number) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

@Injectable()
export class BillingService {
  constructor(
    @InjectModel(Invoice) private readonly invoiceModel: typeof Invoice,
    @InjectModel(InvoiceItem) private readonly itemModel: typeof InvoiceItem,
    @InjectModel(InvoicePayment) private readonly paymentModel: typeof InvoicePayment,
    @InjectModel(CreditNote) private readonly creditNoteModel: typeof CreditNote,
    private readonly auditService: AuditGovernanceService,
  ) {}

  listInvoices(user: RequestUser) {
    return this.invoiceModel.findAll({
      where: { organizationId: user.organizationId },
      include: [
        { model: Customer, attributes: ['id', 'name', 'code'] },
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: InvoiceItem },
        { model: InvoicePayment },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  async getInvoice(user: RequestUser, id: string) {
    const inv = await this.invoiceModel.findOne({
      where: { id, organizationId: user.organizationId },
      include: [
        { model: Customer, attributes: ['id', 'name', 'code', 'email', 'billingAddress'] },
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
        { model: InvoiceItem },
        { model: InvoicePayment },
      ],
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    const creditNotes = await this.creditNoteModel.findAll({
      where: { organizationId: user.organizationId, invoiceId: inv.id },
    });
    return { ...inv.toJSON(), creditNotes };
  }

  async createInvoice(user: RequestUser, dto: Record<string, any>) {
    if (!dto.customerId || !Array.isArray(dto.items) || dto.items.length === 0) {
      throw new BadRequestException('customerId and at least one invoice item are required');
    }
    const invoiceNumber =
      dto.invoiceNumber || `INV-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;
    const existing = await this.invoiceModel.findOne({
      where: { organizationId: user.organizationId, invoiceNumber },
    });
    if (existing) throw new BadRequestException(`Invoice number ${invoiceNumber} already exists`);

    let subtotal = 0;
    let taxAmount = 0;
    const computedItems = dto.items.map((item: any) => {
      const qty = Math.max(0.01, Number(item.quantity || 1));
      const unitPrice = Math.max(0, Number(item.unitPrice || 0));
      const taxRate = Math.max(0, Number(item.taxRate || 0));
      const lineSub = roundMoney(qty * unitPrice);
      const lineTax = roundMoney(lineSub * (taxRate / 100));
      subtotal += lineSub;
      taxAmount += lineTax;
      return {
        description: String(item.description || 'Service Item').trim(),
        quantity: qty,
        unitPrice: roundMoney(unitPrice),
        taxRate: roundMoney(taxRate),
        lineTotal: roundMoney(lineSub + lineTax),
      };
    });

    subtotal = roundMoney(subtotal);
    taxAmount = roundMoney(taxAmount);
    const discountAmount = roundMoney(Math.max(0, Number(dto.discountAmount || 0)));
    const totalAmount = roundMoney(Math.max(0, subtotal + taxAmount - discountAmount));
    const finalize = Boolean(dto.finalize || dto.status === 'sent');

    const invoice = await this.invoiceModel.create({
      organizationId: user.organizationId,
      customerId: dto.customerId,
      projectId: dto.projectId || null,
      invoiceNumber,
      issueDate: dto.issueDate || new Date().toISOString().slice(0, 10),
      dueDate: dto.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      currency: dto.currency || 'USD',
      subtotal,
      taxAmount,
      discountAmount,
      totalAmount,
      paidAmount: 0,
      balanceDue: totalAmount,
      status: finalize ? 'sent' : 'draft',
      isFinalized: finalize,
      paymentTerms: dto.paymentTerms || 'Net 30',
      notes: dto.notes || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as Invoice);

    for (const item of computedItems) {
      await this.itemModel.create({
        organizationId: user.organizationId,
        invoiceId: invoice.id,
        ...item,
        createdBy: user.userId,
        updatedBy: user.userId,
      } as unknown as InvoiceItem);
    }

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'invoice.created',
      entityType: 'invoice',
      entityId: invoice.id,
      summary: `Created invoice ${invoice.invoiceNumber} (${invoice.currency} ${invoice.totalAmount})`,
    });
    return this.getInvoice(user, invoice.id);
  }

  async updateInvoice(user: RequestUser, id: string, dto: Record<string, any>) {
    const invoice = await this.invoiceModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.isFinalized) {
      throw new ForbiddenException(
        'Finalized invoices cannot be modified directly. Issue a credit note for adjustments.',
      );
    }
    const finalize = Boolean(dto.finalize || dto.status === 'sent');
    await invoice.update({
      dueDate: dto.dueDate ?? invoice.dueDate,
      paymentTerms: dto.paymentTerms !== undefined ? dto.paymentTerms : invoice.paymentTerms,
      notes: dto.notes !== undefined ? dto.notes : invoice.notes,
      status: finalize ? 'sent' : dto.status ?? invoice.status,
      isFinalized: finalize || invoice.isFinalized,
      updatedBy: user.userId,
    });
    return invoice;
  }

  async recordPayment(
    user: RequestUser,
    invoiceId: string,
    dto: { amount: number; paymentDate?: string; paymentMethod?: string; transactionRef?: string; notes?: string },
  ) {
    const invoice = await this.invoiceModel.findOne({ where: { id: invoiceId, organizationId: user.organizationId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === 'cancelled') throw new BadRequestException('Cannot record payment on cancelled invoice');

    const amount = roundMoney(Number(dto.amount));
    if (!amount || amount <= 0) throw new BadRequestException('Payment amount must be positive');
    if (amount > roundMoney(Number(invoice.balanceDue) + 0.01)) {
      throw new BadRequestException('Payment amount exceeds remaining invoice balance');
    }

    if (dto.transactionRef) {
      const dup = await this.paymentModel.findOne({
        where: { organizationId: user.organizationId, invoiceId, transactionRef: dto.transactionRef },
      });
      if (dup) throw new BadRequestException('Duplicate transaction reference detected for this invoice');
    }

    const payment = await this.paymentModel.create({
      organizationId: user.organizationId,
      invoiceId,
      amount,
      paymentDate: dto.paymentDate || new Date().toISOString().slice(0, 10),
      paymentMethod: dto.paymentMethod || 'bank_transfer',
      transactionRef: dto.transactionRef || null,
      notes: dto.notes || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as InvoicePayment);

    const newPaid = roundMoney(Number(invoice.paidAmount) + amount);
    const newBalance = roundMoney(Math.max(0, Number(invoice.totalAmount) - newPaid));
    const newStatus: Invoice['status'] = newBalance <= 0 ? 'paid' : 'partially_paid';

    await invoice.update({
      paidAmount: newPaid,
      balanceDue: newBalance,
      status: newStatus,
      isFinalized: true,
      updatedBy: user.userId,
    });

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'invoice.payment_recorded',
      entityType: 'invoice',
      entityId: invoice.id,
      summary: `Recorded payment of ${invoice.currency} ${amount} on ${invoice.invoiceNumber}`,
    });

    return { payment, invoice };
  }

  async issueCreditNote(user: RequestUser, invoiceId: string, dto: { amount: number; reason: string }) {
    const invoice = await this.invoiceModel.findOne({ where: { id: invoiceId, organizationId: user.organizationId } });
    if (!invoice) throw new NotFoundException('Invoice not found');
    const amount = roundMoney(Number(dto.amount));
    if (!amount || amount <= 0 || !dto.reason) {
      throw new BadRequestException('Positive amount and reason are required for a credit note');
    }
    const creditNote = await this.creditNoteModel.create({
      organizationId: user.organizationId,
      invoiceId,
      creditNoteNumber: `CN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      amount,
      reason: dto.reason.trim(),
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as CreditNote);

    const newBalance = roundMoney(Math.max(0, Number(invoice.balanceDue) - amount));
    await invoice.update({
      balanceDue: newBalance,
      status: newBalance <= 0 ? 'paid' : invoice.status,
      updatedBy: user.userId,
    });
    return creditNote;
  }

  async getDashboard(user: RequestUser) {
    const invoices = await this.invoiceModel.findAll({
      where: { organizationId: user.organizationId },
      include: [{ model: Customer, attributes: ['id', 'name'] }],
    });
    const today = new Date().toISOString().slice(0, 10);
    let totalInvoiced = 0;
    let totalCollected = 0;
    let outstanding = 0;
    let overdueCount = 0;
    const revenueByCustomer: Record<string, number> = {};

    for (const inv of invoices) {
      if (inv.status === 'cancelled') continue;
      totalInvoiced += Number(inv.totalAmount || 0);
      totalCollected += Number(inv.paidAmount || 0);
      outstanding += Number(inv.balanceDue || 0);
      if (Number(inv.balanceDue) > 0 && inv.dueDate < today) overdueCount++;
      const custName = inv.customer?.name || 'Unknown';
      revenueByCustomer[custName] = roundMoney((revenueByCustomer[custName] || 0) + Number(inv.totalAmount || 0));
    }

    return {
      invoiceCount: invoices.length,
      totalInvoiced: roundMoney(totalInvoiced),
      totalCollected: roundMoney(totalCollected),
      outstandingBalance: roundMoney(outstanding),
      overdueInvoices: overdueCount,
      revenueByCustomer,
    };
  }
}
