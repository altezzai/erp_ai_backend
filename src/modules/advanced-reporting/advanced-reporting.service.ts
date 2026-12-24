import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ReportTemplate } from './models/report-template.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { Invoice } from '../billing/models/billing.model';
import { Customer } from '../crm/models/crm.model';
import { Branch } from '../branches/models/branch.model';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class AdvancedReportingService {
  constructor(
    @InjectModel(ReportTemplate) private readonly templateModel: typeof ReportTemplate,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(Invoice) private readonly invoiceModel: typeof Invoice,
    @InjectModel(Customer) private readonly customerModel: typeof Customer,
    @InjectModel(Branch) private readonly branchModel: typeof Branch,
  ) {}

  listTemplates(user: RequestUser) {
    return this.templateModel.findAll({
      where: { organizationId: user.organizationId },
      order: [['createdAt', 'DESC']],
    });
  }

  createTemplate(user: RequestUser, dto: Record<string, any>) {
    if (!dto.name || !dto.category) throw new BadRequestException('name and category are required');
    return this.templateModel.create({
      organizationId: user.organizationId,
      name: String(dto.name).trim(),
      category: dto.category,
      config: dto.config || {},
      scheduleFrequency: dto.scheduleFrequency || 'none',
      recipients: Array.isArray(dto.recipients) ? dto.recipients : [],
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as ReportTemplate);
  }

  async runReport(
    user: RequestUser,
    category: 'employee' | 'project' | 'finance' | 'customer' | 'organization',
  ): Promise<{ category: string; generatedAt: string; columns: string[]; rows: Array<Record<string, unknown>> }> {
    if (category === 'finance' && !user.isSuperAdmin && !user.permissions.includes('finance.view')) {
      throw new ForbiddenException('Finance report access requires finance.view permission');
    }

    if (category === 'employee') {
      const emps = await this.employeeModel.findAll({
        where: { organizationId: user.organizationId },
        attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'employmentType', 'employmentStatus'],
      });
      return {
        category,
        generatedAt: new Date().toISOString(),
        columns: ['employeeCode', 'name', 'email', 'employmentType', 'employmentStatus'],
        rows: emps.map((e) => ({
          employeeCode: e.employeeCode,
          name: `${e.firstName} ${e.lastName}`,
          email: e.email,
          employmentType: e.employmentType,
          employmentStatus: e.employmentStatus,
        })),
      };
    }

    if (category === 'project') {
      const projects = await this.projectModel.findAll({
        where: { organizationId: user.organizationId },
        attributes: ['projectKey', 'name', 'projectType', 'status', 'priority', 'budget', 'startDate', 'endDate'],
      });
      return {
        category,
        generatedAt: new Date().toISOString(),
        columns: ['projectKey', 'name', 'projectType', 'status', 'priority', 'budget', 'startDate', 'endDate'],
        rows: projects.map((p) => p.toJSON() as unknown as Record<string, unknown>),
      };
    }

    if (category === 'finance') {
      const invoices = await this.invoiceModel.findAll({
        where: { organizationId: user.organizationId },
        attributes: ['invoiceNumber', 'issueDate', 'dueDate', 'currency', 'totalAmount', 'paidAmount', 'balanceDue', 'status'],
      });
      return {
        category,
        generatedAt: new Date().toISOString(),
        columns: ['invoiceNumber', 'issueDate', 'dueDate', 'currency', 'totalAmount', 'paidAmount', 'balanceDue', 'status'],
        rows: invoices.map((i) => i.toJSON() as unknown as Record<string, unknown>),
      };
    }

    if (category === 'customer') {
      const customers = await this.customerModel.findAll({
        where: { organizationId: user.organizationId },
        attributes: ['code', 'name', 'industry', 'email', 'status'],
      });
      return {
        category,
        generatedAt: new Date().toISOString(),
        columns: ['code', 'name', 'industry', 'email', 'status'],
        rows: customers.map((c) => c.toJSON() as unknown as Record<string, unknown>),
      };
    }

    const branches = await this.branchModel.findAll({
      where: { organizationId: user.organizationId },
      attributes: ['code', 'name', 'city', 'country', 'timezone', 'status'],
    });
    return {
      category: 'organization',
      generatedAt: new Date().toISOString(),
      columns: ['code', 'name', 'city', 'country', 'timezone', 'status'],
      rows: branches.map((b) => b.toJSON() as unknown as Record<string, unknown>),
    };
  }

  async exportCsv(user: RequestUser, category: 'employee' | 'project' | 'finance' | 'customer' | 'organization') {
    const report = await this.runReport(user, category);
    const header = report.columns.join(',');
    const lines = report.rows.map((r) =>
      report.columns
        .map((c) => {
          const val = r[c] === null || r[c] === undefined ? '' : String(r[c]);
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(','),
    );
    return { filename: `${category}-report.csv`, csv: [header, ...lines].join('\n') };
  }
}
