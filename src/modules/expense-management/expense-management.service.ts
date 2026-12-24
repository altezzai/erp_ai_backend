import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { EmployeeCostRate, ExpenseCategory, ExpenseRequest } from './models/expense.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { AuditGovernanceService } from '../audit-governance/audit-governance.service';
import { RequestUser } from '../../common/interfaces/request-user.interface';

const roundMoney = (v: number) => Math.round((Number(v) + Number.EPSILON) * 100) / 100;

@Injectable()
export class ExpenseManagementService {
  constructor(
    @InjectModel(ExpenseCategory) private readonly categoryModel: typeof ExpenseCategory,
    @InjectModel(ExpenseRequest) private readonly expenseModel: typeof ExpenseRequest,
    @InjectModel(EmployeeCostRate) private readonly costRateModel: typeof EmployeeCostRate,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(Worklog) private readonly worklogModel: typeof Worklog,
    private readonly auditService: AuditGovernanceService,
  ) {}

  listCategories(user: RequestUser) {
    return this.categoryModel.findAll({
      where: { organizationId: user.organizationId, isActive: true },
      order: [['name', 'ASC']],
    });
  }

  async listExpenses(user: RequestUser, query: { status?: string; projectId?: string; mineOnly?: boolean }) {
    const where: Record<string, any> = { organizationId: user.organizationId };
    if (query.status) where.status = query.status;
    if (query.projectId) where.projectId = query.projectId;
    const canViewAll = user.isSuperAdmin || user.permissions.includes('finance.view');
    if (query.mineOnly || !canViewAll) {
      where.employeeId = user.employeeId || '00000000-0000-0000-0000-000000000000';
    }
    return this.expenseModel.findAll({
      where,
      include: [
        { model: Employee, attributes: ['id', 'firstName', 'lastName', 'email'] },
        { model: Project, attributes: ['id', 'name', 'projectKey'] },
      ],
      order: [['expenseDate', 'DESC']],
    });
  }

  async createExpense(user: RequestUser, dto: Record<string, any>) {
    const employeeId = dto.employeeId || user.employeeId;
    if (!employeeId) throw new BadRequestException('Employee profile is required to submit an expense');
    const amount = roundMoney(Number(dto.amount));
    if (!amount || amount <= 0) throw new BadRequestException('Expense amount must be greater than zero');
    if (!dto.categoryName && !dto.categoryId) throw new BadRequestException('Expense category is required');

    let categoryName = dto.categoryName || 'Other';
    if (dto.categoryId) {
      const cat = await this.categoryModel.findOne({
        where: { id: dto.categoryId, organizationId: user.organizationId },
      });
      if (cat) categoryName = cat.name;
    }

    return this.expenseModel.create({
      organizationId: user.organizationId,
      employeeId,
      categoryId: dto.categoryId || null,
      categoryName,
      projectId: dto.projectId || null,
      costCenter: dto.costCenter || null,
      amount,
      currency: dto.currency || 'USD',
      expenseDate: dto.expenseDate || new Date().toISOString().slice(0, 10),
      description: dto.description || null,
      receiptUrl: dto.receiptUrl || null,
      status: dto.status === 'draft' ? 'draft' : 'submitted',
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as ExpenseRequest);
  }

  async reviewExpense(user: RequestUser, id: string, status: 'approved' | 'rejected' | 'paid', reviewNote?: string) {
    const expense = await this.expenseModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!expense) throw new NotFoundException('Expense request not found');
    await expense.update({
      status,
      reviewedBy: user.userId,
      reviewedAt: new Date(),
      reviewNote: reviewNote || null,
      updatedBy: user.userId,
    });
    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: `expense.${status}`,
      entityType: 'expense_request',
      entityId: expense.id,
      summary: `Expense ${expense.id} marked ${status} (${expense.currency} ${expense.amount})`,
    });
    return expense;
  }

  async setEmployeeCostRate(user: RequestUser, dto: { employeeId: string; hourlyCostRate: number; billableHourlyRate?: number; currency?: string; effectiveFrom?: string }) {
    if (!dto.employeeId || Number(dto.hourlyCostRate) <= 0) {
      throw new BadRequestException('employeeId and positive hourlyCostRate are required');
    }
    return this.costRateModel.create({
      organizationId: user.organizationId,
      employeeId: dto.employeeId,
      hourlyCostRate: roundMoney(dto.hourlyCostRate),
      billableHourlyRate: roundMoney(dto.billableHourlyRate || 0),
      currency: dto.currency || 'USD',
      effectiveFrom: dto.effectiveFrom || new Date().toISOString().slice(0, 10),
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as EmployeeCostRate);
  }

  async getProjectCostSummary(user: RequestUser, projectId: string) {
    const project = await this.projectModel.findOne({ where: { id: projectId, organizationId: user.organizationId } });
    if (!project) throw new NotFoundException('Project not found');

    const [expenses, worklogs, rates] = await Promise.all([
      this.expenseModel.findAll({
        where: { organizationId: user.organizationId, projectId, status: ['approved', 'paid'] },
      }),
      this.worklogModel.findAll({ where: { organizationId: user.organizationId, projectId } }),
      this.costRateModel.findAll({
        where: { organizationId: user.organizationId },
        order: [['effectiveFrom', 'DESC']],
      }),
    ]);

    const rateByEmp = new Map<string, number>();
    for (const r of rates) {
      if (!rateByEmp.has(r.employeeId)) rateByEmp.set(r.employeeId, Number(r.hourlyCostRate));
    }

    const approvedExpenses = roundMoney(expenses.reduce((s, e) => s + Number(e.amount || 0), 0));
    let worklogCost = 0;
    let ratedWorklogHours = 0;
    let unratedWorklogHours = 0;
    for (const w of worklogs) {
      const hours = Number(w.durationMinutes || 0) / 60;
      const rate = rateByEmp.get(w.employeeId);
      if (rate !== undefined) {
        worklogCost += hours * rate;
        ratedWorklogHours += hours;
      } else {
        unratedWorklogHours += hours;
      }
    }
    worklogCost = roundMoney(worklogCost);
    const actualCost = roundMoney(approvedExpenses + worklogCost);
    const budget = roundMoney(Number(project.budget || 0));

    return {
      projectId: project.id,
      projectName: project.name,
      estimatedBudget: budget,
      approvedExpenses,
      worklogCost,
      ratedWorklogHours: roundMoney(ratedWorklogHours),
      unratedWorklogHours: roundMoney(unratedWorklogHours),
      actualCost,
      remainingBudget: roundMoney(budget - actualCost),
      costVariancePercent: budget > 0 ? roundMoney(((budget - actualCost) / budget) * 100) : null,
    };
  }

  async getSummary(user: RequestUser) {
    const all = await this.expenseModel.findAll({ where: { organizationId: user.organizationId } });
    const byCategory: Record<string, number> = {};
    let approvedTotal = 0;
    let pendingTotal = 0;
    for (const e of all) {
      const amt = Number(e.amount || 0);
      byCategory[e.categoryName] = roundMoney((byCategory[e.categoryName] || 0) + amt);
      if (e.status === 'approved' || e.status === 'paid') approvedTotal += amt;
      if (e.status === 'submitted' || e.status === 'under_review') pendingTotal += amt;
    }
    return {
      totalCount: all.length,
      approvedTotal: roundMoney(approvedTotal),
      pendingTotal: roundMoney(pendingTotal),
      byCategory,
    };
  }
}
