import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Customer, CrmLead, CrmOpportunity } from './models/crm.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { AuditGovernanceService } from '../audit-governance/audit-governance.service';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class CrmService {
  constructor(
    @InjectModel(Customer) private readonly customerModel: typeof Customer,
    @InjectModel(CrmLead) private readonly leadModel: typeof CrmLead,
    @InjectModel(CrmOpportunity) private readonly opportunityModel: typeof CrmOpportunity,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    private readonly auditService: AuditGovernanceService,
  ) {}

  // Customers
  listCustomers(user: RequestUser) {
    return this.customerModel.findAll({
      where: { organizationId: user.organizationId },
      include: [{ model: Employee, as: 'accountManager', attributes: ['id', 'firstName', 'lastName'] }],
      order: [['createdAt', 'DESC']],
    });
  }

  async createCustomer(user: RequestUser, dto: Record<string, any>) {
    if (!dto.name) throw new BadRequestException('Customer name is required');
    const code = (
      dto.code ||
      String(dto.name)
        .replace(/[^A-Za-z0-9]/g, '')
        .slice(0, 6)
        .toUpperCase() +
        '-' +
        Math.floor(100 + Math.random() * 900)
    ).toUpperCase();

    const existing = await this.customerModel.findOne({
      where: { organizationId: user.organizationId, code },
    });
    if (existing) throw new BadRequestException(`Customer code ${code} already exists`);

    const customer = await this.customerModel.create({
      organizationId: user.organizationId,
      branchId: dto.branchId || null,
      name: String(dto.name).trim(),
      code,
      industry: dto.industry || null,
      email: dto.email || null,
      phone: dto.phone || null,
      website: dto.website || null,
      billingAddress: dto.billingAddress || null,
      gstin: dto.gstin ? String(dto.gstin).trim().toUpperCase() : null,
      taxId: dto.taxId || null,
      contacts: Array.isArray(dto.contacts) ? dto.contacts : [],
      accountManagerId: dto.accountManagerId || user.employeeId || null,
      status: dto.status || 'active',
      notes: dto.notes || null,
      customFields: dto.customFields || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as Customer);

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'customer.created',
      entityType: 'customer',
      entityId: customer.id,
      summary: `Created customer ${customer.name} (${customer.code})`,
    });
    return customer;
  }

  async getCustomer(user: RequestUser, id: string) {
    const customer = await this.customerModel.findOne({
      where: { id, organizationId: user.organizationId },
      include: [{ model: Employee, as: 'accountManager', attributes: ['id', 'firstName', 'lastName', 'email'] }],
    });
    if (!customer) throw new NotFoundException('Customer not found');
    const projects = await this.projectModel.findAll({
      where: { organizationId: user.organizationId, customerId: customer.id },
      attributes: ['id', 'name', 'projectKey', 'status', 'startDate', 'endDate', 'budget'],
    });
    return { ...customer.toJSON(), projects };
  }

  async updateCustomer(user: RequestUser, id: string, dto: Record<string, any>) {
    const customer = await this.customerModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!customer) throw new NotFoundException('Customer not found');
    await customer.update({
      name: dto.name ?? customer.name,
      industry: dto.industry !== undefined ? dto.industry : customer.industry,
      email: dto.email !== undefined ? dto.email : customer.email,
      phone: dto.phone !== undefined ? dto.phone : customer.phone,
      website: dto.website !== undefined ? dto.website : customer.website,
      billingAddress: dto.billingAddress !== undefined ? dto.billingAddress : customer.billingAddress,
      gstin:
        dto.gstin !== undefined
          ? dto.gstin
            ? String(dto.gstin).trim().toUpperCase()
            : null
          : customer.gstin,
      taxId: dto.taxId !== undefined ? dto.taxId : customer.taxId,
      contacts: dto.contacts ?? customer.contacts,
      accountManagerId: dto.accountManagerId !== undefined ? dto.accountManagerId : customer.accountManagerId,
      status: dto.status ?? customer.status,
      notes: dto.notes !== undefined ? dto.notes : customer.notes,
      updatedBy: user.userId,
    });
    return customer;
  }

  private assertCanManageCustomers(user: RequestUser) {
    const allowed =
      user.isSuperAdmin ||
      (user.permissions ?? []).includes('crm.manage') ||
      (user.permissions ?? []).includes('finance.manage');
    if (!allowed) {
      throw new ForbiddenException('Insufficient permissions. Required: crm.manage or finance.manage');
    }
  }

  async deleteCustomer(user: RequestUser, id: string) {
    this.assertCanManageCustomers(user);
    const customer = await this.customerModel.findOne({
      where: { id, organizationId: user.organizationId },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    await customer.destroy();

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'customer.deleted',
      entityType: 'customer',
      entityId: customer.id,
      summary: `Moved customer ${customer.name} (${customer.code}) to Trash`,
    });

    return { deleted: true, id: customer.id };
  }

  async findTrashCustomers(user: RequestUser) {
    this.assertCanManageCustomers(user);
    return this.customerModel.findAll({
      where: { organizationId: user.organizationId, deletedAt: { [Op.ne]: null } },
      paranoid: false,
      attributes: ['id', 'name', 'code', 'gstin', 'email', 'phone', 'billingAddress', 'deletedAt'],
      order: [['deletedAt', 'DESC']],
    });
  }

  async restoreCustomer(user: RequestUser, id: string) {
    this.assertCanManageCustomers(user);
    const customer = await this.customerModel.findOne({
      where: { id, organizationId: user.organizationId },
      paranoid: false,
    });
    if (!customer) throw new NotFoundException('Customer not found');
    if (!customer.deletedAt) {
      throw new BadRequestException('Customer is not in Trash');
    }

    await customer.restore();

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'customer.restored',
      entityType: 'customer',
      entityId: customer.id,
      summary: `Restored customer ${customer.name} (${customer.code}) from Trash`,
    });

    return customer;
  }

  async permanentDeleteCustomer(user: RequestUser, id: string) {
    this.assertCanManageCustomers(user);
    const customer = await this.customerModel.findOne({
      where: { id, organizationId: user.organizationId },
      paranoid: false,
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const sequelize = this.customerModel.sequelize!;
    const [[row]] = (await sequelize.query(
      'SELECT COUNT(*) AS cnt FROM invoices WHERE organization_id = :orgId AND customer_id = :customerId AND deleted_at IS NULL',
      { replacements: { orgId: user.organizationId, customerId: customer.id } },
    )) as unknown as [Array<{ cnt: number | string }>];

    const activeInvoiceCount = Number(row?.cnt || 0);
    if (activeInvoiceCount > 0) {
      throw new BadRequestException(
        `Cannot permanently delete customer "${customer.name}" while they still have ${activeInvoiceCount} active invoice(s). Delete those invoices first.`,
      );
    }

    await sequelize.transaction(async (transaction) => {
      const replacements = { orgId: user.organizationId, customerId: customer.id };

      // Clean up any trashed invoices and their children
      await sequelize.query(
        'DELETE FROM invoice_items WHERE invoice_id IN (SELECT id FROM invoices WHERE organization_id = :orgId AND customer_id = :customerId)',
        { replacements, transaction },
      );
      await sequelize.query(
        'DELETE FROM invoice_payments WHERE invoice_id IN (SELECT id FROM invoices WHERE organization_id = :orgId AND customer_id = :customerId)',
        { replacements, transaction },
      );
      await sequelize.query(
        'DELETE FROM credit_notes WHERE invoice_id IN (SELECT id FROM invoices WHERE organization_id = :orgId AND customer_id = :customerId)',
        { replacements, transaction },
      );
      await sequelize.query(
        'DELETE FROM invoices WHERE organization_id = :orgId AND customer_id = :customerId',
        { replacements, transaction },
      );

      // Clean up or unlink other customer FKs
      await sequelize.query(
        'DELETE FROM client_project_access WHERE customer_id = :customerId',
        { replacements, transaction },
      );
      await sequelize.query(
        'DELETE FROM client_deliverable_approvals WHERE customer_id = :customerId',
        { replacements, transaction },
      );
      await sequelize.query(
        'DELETE FROM client_support_requests WHERE customer_id = :customerId',
        { replacements, transaction },
      );
      await sequelize.query('DELETE FROM contracts WHERE customer_id = :customerId', {
        replacements,
        transaction,
      });
      await sequelize.query(
        'UPDATE crm_leads SET converted_customer_id = NULL WHERE converted_customer_id = :customerId',
        { replacements, transaction },
      );
      await sequelize.query(
        'UPDATE crm_opportunities SET customer_id = NULL WHERE customer_id = :customerId',
        { replacements, transaction },
      );
      await sequelize.query(
        'UPDATE projects SET customer_id = NULL WHERE customer_id = :customerId',
        { replacements, transaction },
      );
      await sequelize.query(
        'UPDATE enterprise_documents SET customer_id = NULL WHERE customer_id = :customerId',
        { replacements, transaction },
      );

      await customer.destroy({ force: true, transaction });
    });

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'customer.permanently_deleted',
      entityType: 'customer',
      entityId: customer.id,
      summary: `Permanently deleted customer ${customer.name} (${customer.code})`,
    });

    return { permanentlyDeleted: true, id: customer.id };
  }

  // Leads
  listLeads(user: RequestUser, status?: string) {
    const where: Record<string, unknown> = { organizationId: user.organizationId };
    if (status) where.status = status;
    return this.leadModel.findAll({
      where,
      include: [{ model: Employee, as: 'owner', attributes: ['id', 'firstName', 'lastName'] }],
      order: [['createdAt', 'DESC']],
    });
  }

  createLead(user: RequestUser, dto: Record<string, any>) {
    if (!dto.leadName || !dto.companyName) {
      throw new BadRequestException('leadName and companyName are required');
    }
    return this.leadModel.create({
      organizationId: user.organizationId,
      branchId: dto.branchId || null,
      leadName: String(dto.leadName).trim(),
      companyName: String(dto.companyName).trim(),
      email: dto.email || null,
      phone: dto.phone || null,
      source: dto.source || 'Inbound',
      interestedServices: dto.interestedServices || null,
      estimatedValue: Number(dto.estimatedValue || 0),
      ownerEmployeeId: dto.ownerEmployeeId || user.employeeId || null,
      followUpDate: dto.followUpDate || null,
      status: dto.status || 'new',
      notes: dto.notes || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as CrmLead);
  }

  async updateLead(user: RequestUser, id: string, dto: Record<string, any>) {
    const lead = await this.leadModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!lead) throw new NotFoundException('Lead not found');
    await lead.update({
      leadName: dto.leadName ?? lead.leadName,
      companyName: dto.companyName ?? lead.companyName,
      email: dto.email !== undefined ? dto.email : lead.email,
      phone: dto.phone !== undefined ? dto.phone : lead.phone,
      source: dto.source !== undefined ? dto.source : lead.source,
      interestedServices: dto.interestedServices !== undefined ? dto.interestedServices : lead.interestedServices,
      estimatedValue: dto.estimatedValue !== undefined ? Number(dto.estimatedValue) : lead.estimatedValue,
      followUpDate: dto.followUpDate !== undefined ? dto.followUpDate : lead.followUpDate,
      status: dto.status ?? lead.status,
      notes: dto.notes !== undefined ? dto.notes : lead.notes,
      updatedBy: user.userId,
    });
    return lead;
  }

  // Opportunities
  listOpportunities(user: RequestUser) {
    return this.opportunityModel.findAll({
      where: { organizationId: user.organizationId },
      include: [
        { model: Customer, attributes: ['id', 'name', 'code'] },
        { model: Employee, as: 'salesEmployee', attributes: ['id', 'firstName', 'lastName'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  createOpportunity(user: RequestUser, dto: Record<string, any>) {
    if (!dto.title) throw new BadRequestException('Opportunity title is required');
    return this.opportunityModel.create({
      organizationId: user.organizationId,
      leadId: dto.leadId || null,
      customerId: dto.customerId || null,
      title: String(dto.title).trim(),
      expectedValue: Number(dto.expectedValue || 0),
      probability: Math.min(100, Math.max(0, Number(dto.probability ?? 25))),
      expectedCloseDate: dto.expectedCloseDate || null,
      salesEmployeeId: dto.salesEmployeeId || user.employeeId || null,
      stage: dto.stage || 'discovery',
      notes: dto.notes || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as CrmOpportunity);
  }

  async updateOpportunityStage(user: RequestUser, id: string, stage: CrmOpportunity['stage']) {
    const opp = await this.opportunityModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!opp) throw new NotFoundException('Opportunity not found');
    const probMap: Record<CrmOpportunity['stage'], number> = {
      discovery: 20,
      proposal: 50,
      negotiation: 75,
      won: 100,
      lost: 0,
    };
    await opp.update({ stage, probability: probMap[stage] ?? opp.probability, updatedBy: user.userId });
    return opp;
  }

  async convertWonOpportunityToProject(
    user: RequestUser,
    opportunityId: string,
    dto: { projectName?: string; projectKey?: string },
  ) {
    const opp = await this.opportunityModel.findOne({
      where: { id: opportunityId, organizationId: user.organizationId },
    });
    if (!opp) throw new NotFoundException('Opportunity not found');
    if (opp.stage !== 'won') {
      throw new BadRequestException('Only won opportunities can be converted to a project');
    }
    if (opp.convertedProjectId) {
      throw new BadRequestException('This opportunity has already been converted to a project');
    }

    let customerId = opp.customerId;
    if (!customerId) {
      const lead = opp.leadId
        ? await this.leadModel.findOne({ where: { id: opp.leadId, organizationId: user.organizationId } })
        : null;
      const customerName = lead?.companyName || opp.title;
      const customer = await this.createCustomer(user, {
        name: customerName,
        email: lead?.email || null,
        phone: lead?.phone || null,
      });
      customerId = customer.id;
      if (lead) await lead.update({ convertedCustomerId: customer.id, status: 'won' });
    }

    const projectName = (dto.projectName || opp.title).trim();
    const rawKey = (dto.projectKey || projectName.replace(/[^A-Za-z]/g, '').slice(0, 4) || 'CRM').toUpperCase();
    let projectKey = rawKey;
    const keyConflict = await this.projectModel.findOne({
      where: { organizationId: user.organizationId, projectKey },
    });
    if (keyConflict) {
      projectKey = `${rawKey.slice(0, 3)}${Math.floor(10 + Math.random() * 89)}`;
    }

    const project = await this.projectModel.create({
      organizationId: user.organizationId,
      customerId,
      name: projectName,
      projectKey,
      projectType: 'Client Project',
      status: 'planning',
      priority: 'high',
      budget: Number(opp.expectedValue || 0),
      projectManagerId: opp.salesEmployeeId || user.employeeId || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as Project);

    await opp.update({ customerId, convertedProjectId: project.id, updatedBy: user.userId });
    return { opportunity: opp, customerId, project };
  }

  async getDashboard(user: RequestUser) {
    const [leads, opportunities, customers] = await Promise.all([
      this.leadModel.findAll({ where: { organizationId: user.organizationId } }),
      this.opportunityModel.findAll({ where: { organizationId: user.organizationId } }),
      this.customerModel.count({ where: { organizationId: user.organizationId } }),
    ]);

    const pipelineValue = opportunities
      .filter((o) => !['won', 'lost'].includes(o.stage))
      .reduce((s, o) => s + Number(o.expectedValue || 0), 0);
    const wonValue = opportunities
      .filter((o) => o.stage === 'won')
      .reduce((s, o) => s + Number(o.expectedValue || 0), 0);

    return {
      totalLeads: leads.length,
      qualifiedLeads: leads.filter((l) => ['qualified', 'proposal_sent', 'negotiation', 'won'].includes(l.status)).length,
      totalCustomers: customers,
      totalOpportunities: opportunities.length,
      wonOpportunities: opportunities.filter((o) => o.stage === 'won').length,
      lostOpportunities: opportunities.filter((o) => o.stage === 'lost').length,
      pipelineValue: Number(pipelineValue.toFixed(2)),
      wonValue: Number(wonValue.toFixed(2)),
      upcomingFollowUps: leads
        .filter((l) => l.followUpDate && !['won', 'lost'].includes(l.status))
        .sort((a, b) => String(a.followUpDate).localeCompare(String(b.followUpDate)))
        .slice(0, 8),
    };
  }
}
