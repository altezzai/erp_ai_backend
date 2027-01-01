import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { CreditNote, Invoice, InvoiceItem, InvoicePayment } from './models/billing.model';
import { Customer } from '../crm/models/crm.model';
import { Project } from '../projects/models/project.model';
import { Organization } from '../organizations/models/organization.model';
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

  private getInvoiceIncludes() {
    return [
      {
        model: Customer,
        attributes: ['id', 'name', 'code', 'email', 'phone', 'billingAddress', 'gstin', 'taxId'],
      },
      { model: Project, attributes: ['id', 'name', 'projectKey'] },
      {
        model: Organization,
        attributes: [
          'id',
          'name',
          'address',
          'city',
          'state',
          'postalCode',
          'phone',
          'email',
          'billingEmail',
          'gstin',
          'logoUrl',
          'signatureUrl',
        ],
      },
      { model: InvoiceItem },
      { model: InvoicePayment },
    ];
  }

  private formatInvoice(inv: Invoice, extra?: Record<string, unknown>) {
    const json = inv.toJSON() as unknown as Record<string, unknown>;
    return {
      ...json,
      invoiceDate: inv.issueDate,
      ...(extra ?? {}),
    };
  }

  async listInvoices(user: RequestUser) {
    const rows = await this.invoiceModel.findAll({
      where: { organizationId: user.organizationId },
      include: this.getInvoiceIncludes(),
      order: [['createdAt', 'DESC']],
    });
    return rows.map((inv) => this.formatInvoice(inv));
  }

  async getInvoice(user: RequestUser, id: string) {
    const inv = await this.invoiceModel.findOne({
      where: { id, organizationId: user.organizationId },
      include: this.getInvoiceIncludes(),
    });
    if (!inv) throw new NotFoundException('Invoice not found');
    const creditNotes = await this.creditNoteModel.findAll({
      where: { organizationId: user.organizationId, invoiceId: inv.id },
    });
    return this.formatInvoice(inv, { creditNotes });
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

    const rawTaxType = String(dto.taxType || 'IGST').toUpperCase();
    const taxType: 'IGST' | 'CGST_SGST' | 'NONE' =
      rawTaxType === 'CGST_SGST' || rawTaxType === 'NONE' ? rawTaxType : 'IGST';
    const invoiceTaxRate =
      taxType === 'NONE'
        ? 0
        : roundMoney(Math.max(0, Number(dto.taxRate !== undefined ? dto.taxRate : 18)));

    let subtotal = 0;
    let taxAmount = 0;
    const computedItems = dto.items.map((item: any) => {
      const qty = Math.max(0.01, Number(item.quantity || 1));
      const unitPrice = Math.max(0, Number(item.unitPrice || 0));
      const itemTaxRate =
        taxType === 'NONE'
          ? 0
          : Math.max(0, Number(item.taxRate !== undefined ? item.taxRate : invoiceTaxRate));
      const lineSub = roundMoney(qty * unitPrice);
      const lineTax = roundMoney(lineSub * (itemTaxRate / 100));
      subtotal += lineSub;
      taxAmount += lineTax;
      return {
        description: String(item.description || 'Service Item').trim(),
        hsnCode: item.hsnCode ? String(item.hsnCode).trim() : null,
        quantity: qty,
        unitPrice: roundMoney(unitPrice),
        taxRate: roundMoney(itemTaxRate),
        lineTotal: roundMoney(lineSub + lineTax),
      };
    });

    subtotal = roundMoney(subtotal);
    taxAmount = roundMoney(taxAmount);
    const discountAmount = roundMoney(Math.max(0, Number(dto.discountAmount || 0)));
    const totalAmount = roundMoney(Math.max(0, subtotal + taxAmount - discountAmount));
    const finalize = Boolean(dto.finalize || dto.status === 'sent');
    const resolvedIssueDate =
      dto.invoiceDate || dto.issueDate || new Date().toISOString().slice(0, 10);

    const invoice = await this.invoiceModel.create({
      organizationId: user.organizationId,
      customerId: dto.customerId,
      projectId: dto.projectId || null,
      projectName: dto.projectName ? String(dto.projectName).trim() : null,
      invoiceNumber,
      issueDate: resolvedIssueDate,
      dueDate: dto.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
      currency: dto.currency || 'INR',
      taxType,
      taxRate: invoiceTaxRate,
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
      termsAndConditions: dto.termsAndConditions || null,
      includeSignature: dto.includeSignature !== undefined ? Boolean(dto.includeSignature) : true,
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
    if (invoice.status === 'paid') {
      throw new BadRequestException('Paid invoices cannot be edited.');
    }

    const rawTaxType = String(dto.taxType ?? invoice.taxType ?? 'IGST').toUpperCase();
    const taxType: 'IGST' | 'CGST_SGST' | 'NONE' =
      rawTaxType === 'CGST_SGST' || rawTaxType === 'NONE' ? rawTaxType : 'IGST';
    const invoiceTaxRate =
      taxType === 'NONE'
        ? 0
        : roundMoney(
            Math.max(0, Number(dto.taxRate !== undefined ? dto.taxRate : invoice.taxRate ?? 18)),
          );
    const discountAmount = roundMoney(
      Math.max(
        0,
        Number(dto.discountAmount !== undefined ? dto.discountAmount : invoice.discountAmount ?? 0),
      ),
    );
    const finalize = Boolean(dto.finalize || dto.status === 'sent');
    const nextIssueDate = dto.invoiceDate ?? dto.issueDate ?? invoice.issueDate;

    const runInTransaction = async (cb: (transaction?: any) => Promise<void>) => {
      if (this.invoiceModel.sequelize) {
        await this.invoiceModel.sequelize.transaction(async (transaction) => cb(transaction));
      } else {
        await cb(undefined);
      }
    };

    await runInTransaction(async (transaction) => {
      let subtotal = roundMoney(Number(invoice.subtotal || 0));
      let taxAmount = roundMoney(Number(invoice.taxAmount || 0));

      if (Array.isArray(dto.items)) {
        if (dto.items.length === 0) {
          throw new BadRequestException('At least one invoice item is required');
        }
        subtotal = 0;
        taxAmount = 0;
        const computedItems = dto.items.map((item: any) => {
          const qty = Math.max(0.01, Number(item.quantity || 1));
          const unitPrice = Math.max(0, Number(item.unitPrice || 0));
          const itemTaxRate =
            taxType === 'NONE'
              ? 0
              : Math.max(0, Number(item.taxRate !== undefined ? item.taxRate : invoiceTaxRate));
          const lineSub = roundMoney(qty * unitPrice);
          const lineTax = roundMoney(lineSub * (itemTaxRate / 100));
          subtotal += lineSub;
          taxAmount += lineTax;
          return {
            description: String(item.description || 'Service Item').trim(),
            hsnCode: item.hsnCode ? String(item.hsnCode).trim() : null,
            quantity: qty,
            unitPrice: roundMoney(unitPrice),
            taxRate: roundMoney(itemTaxRate),
            lineTotal: roundMoney(lineSub + lineTax),
          };
        });
        subtotal = roundMoney(subtotal);
        taxAmount = roundMoney(taxAmount);

        await this.itemModel.destroy({
          where: { organizationId: user.organizationId, invoiceId: invoice.id },
          transaction,
        });

        for (const item of computedItems) {
          await this.itemModel.create(
            {
              organizationId: user.organizationId,
              invoiceId: invoice.id,
              ...item,
              createdBy: user.userId,
              updatedBy: user.userId,
            } as unknown as InvoiceItem,
            { transaction },
          );
        }
      } else if (dto.taxType !== undefined || dto.taxRate !== undefined) {
        taxAmount = taxType === 'NONE' ? 0 : roundMoney(subtotal * (invoiceTaxRate / 100));
      }

      const totalAmount = roundMoney(Math.max(0, subtotal + taxAmount - discountAmount));
      const paidAmount = roundMoney(Number(invoice.paidAmount || 0));
      const balanceDue = roundMoney(Math.max(0, totalAmount - paidAmount));

      await invoice.update(
        {
          customerId: dto.customerId ?? invoice.customerId,
          projectId: dto.projectId !== undefined ? dto.projectId : invoice.projectId,
          projectName: dto.projectName !== undefined ? dto.projectName : invoice.projectName,
          invoiceNumber: dto.invoiceNumber ?? invoice.invoiceNumber,
          issueDate: nextIssueDate,
          dueDate: dto.dueDate ?? invoice.dueDate,
          currency: dto.currency ?? invoice.currency,
          taxType,
          taxRate: invoiceTaxRate,
          subtotal,
          taxAmount,
          discountAmount,
          totalAmount,
          balanceDue,
          paymentTerms: dto.paymentTerms !== undefined ? dto.paymentTerms : invoice.paymentTerms,
          notes: dto.notes !== undefined ? dto.notes : invoice.notes,
          termsAndConditions:
            dto.termsAndConditions !== undefined
              ? dto.termsAndConditions
              : invoice.termsAndConditions,
          includeSignature:
            dto.includeSignature !== undefined
              ? Boolean(dto.includeSignature)
              : invoice.includeSignature,
          status: finalize ? 'sent' : dto.status ?? invoice.status,
          isFinalized: finalize || invoice.isFinalized,
          updatedBy: user.userId,
        },
        { transaction },
      );
    });

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'invoice.updated',
      entityType: 'invoice',
      entityId: invoice.id,
      summary: `Updated invoice ${invoice.invoiceNumber}`,
    });

    return this.getInvoice(user, invoice.id);
  }

  async deleteInvoice(user: RequestUser, id: string) {
    const invoice = await this.invoiceModel.findOne({
      where: { id, organizationId: user.organizationId },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.status === 'paid') {
      throw new BadRequestException('Paid invoices cannot be deleted.');
    }

    await invoice.destroy();

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'invoice.deleted',
      entityType: 'invoice',
      entityId: invoice.id,
      summary: `Moved invoice ${invoice.invoiceNumber} to Trash`,
    });

    return { deleted: true, id: invoice.id };
  }

  async findTrashInvoices(user: RequestUser) {
    return this.invoiceModel.findAll({
      where: { organizationId: user.organizationId, deletedAt: { [Op.ne]: null } },
      paranoid: false,
      attributes: ['id', 'invoiceNumber', 'totalAmount', 'status', 'dueDate', 'deletedAt'],
      include: [{ model: Customer, attributes: ['id', 'name'], paranoid: false }],
      order: [['deletedAt', 'DESC']],
    });
  }

  async restoreInvoice(user: RequestUser, id: string) {
    const invoice = await this.invoiceModel.findOne({
      where: { id, organizationId: user.organizationId },
      paranoid: false,
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (!invoice.deletedAt) {
      throw new BadRequestException('Invoice is not in Trash');
    }

    await invoice.restore();

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'invoice.restored',
      entityType: 'invoice',
      entityId: invoice.id,
      summary: `Restored invoice ${invoice.invoiceNumber} from Trash`,
    });

    return this.getInvoice(user, invoice.id);
  }

  async permanentDeleteInvoice(user: RequestUser, id: string) {
    const invoice = await this.invoiceModel.findOne({
      where: { id, organizationId: user.organizationId },
      paranoid: false,
    });
    if (!invoice) throw new NotFoundException('Invoice not found');

    const runInTransaction = async (cb: (transaction?: any) => Promise<void>) => {
      if (this.invoiceModel.sequelize) {
        await this.invoiceModel.sequelize.transaction(async (transaction) => cb(transaction));
      } else {
        await cb(undefined);
      }
    };

    await runInTransaction(async (transaction) => {
      await this.itemModel.destroy({
        where: { organizationId: user.organizationId, invoiceId: invoice.id },
        transaction,
      });
      await this.paymentModel.destroy({
        where: { organizationId: user.organizationId, invoiceId: invoice.id },
        transaction,
      });
      await this.creditNoteModel.destroy({
        where: { organizationId: user.organizationId, invoiceId: invoice.id },
        transaction,
      });
      await invoice.destroy({ force: true, transaction });
    });

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'invoice.permanently_deleted',
      entityType: 'invoice',
      entityId: invoice.id,
      summary: `Permanently deleted invoice ${invoice.invoiceNumber}`,
    });

    return { permanentlyDeleted: true, id: invoice.id };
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
