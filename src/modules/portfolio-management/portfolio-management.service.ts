import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import {
  PortfolioProject,
  PortfolioRisk,
  ProjectPortfolio,
  StrategicObjective,
} from './models/portfolio.model';
import { Project } from '../projects/models/project.model';
import { Task } from '../tasks/models/task.model';
import { Employee } from '../employees/models/employee.model';
import { ExpenseRequest } from '../expense-management/models/expense.model';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class PortfolioManagementService {
  constructor(
    @InjectModel(ProjectPortfolio) private readonly portfolioModel: typeof ProjectPortfolio,
    @InjectModel(PortfolioProject) private readonly linkModel: typeof PortfolioProject,
    @InjectModel(StrategicObjective) private readonly objectiveModel: typeof StrategicObjective,
    @InjectModel(PortfolioRisk) private readonly riskModel: typeof PortfolioRisk,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(ExpenseRequest) private readonly expenseModel: typeof ExpenseRequest,
  ) {}

  async list(user: RequestUser) {
    const portfolios = await this.portfolioModel.findAll({
      where: { organizationId: user.organizationId },
      include: [{ model: Employee, as: 'portfolioManager', attributes: ['id', 'firstName', 'lastName'] }],
      order: [['createdAt', 'DESC']],
    });
    return Promise.all(
      portfolios.map(async (p) => {
        const [projectCount, openRisks] = await Promise.all([
          this.linkModel.count({ where: { organizationId: user.organizationId, portfolioId: p.id } }),
          this.riskModel.count({ where: { organizationId: user.organizationId, portfolioId: p.id, status: ['open', 'mitigating'] } }),
        ]);
        return { ...p.toJSON(), projectCount, openRisks };
      }),
    );
  }

  async create(user: RequestUser, dto: Record<string, any>) {
    if (!dto.name) throw new BadRequestException('Portfolio name is required');
    const portfolio = await this.portfolioModel.create({
      organizationId: user.organizationId,
      name: String(dto.name).trim(),
      description: dto.description || null,
      portfolioManagerId: dto.portfolioManagerId || user.employeeId || null,
      budget: Number(dto.budget || 0),
      startDate: dto.startDate || null,
      endDate: dto.endDate || null,
      status: dto.status || 'active',
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as ProjectPortfolio);

    if (Array.isArray(dto.projectIds)) {
      for (const projectId of dto.projectIds) {
        await this.addProject(user, portfolio.id, projectId);
      }
    }
    return portfolio;
  }

  async addProject(user: RequestUser, portfolioId: string, projectId: string) {
    const [portfolio, project] = await Promise.all([
      this.portfolioModel.findOne({ where: { id: portfolioId, organizationId: user.organizationId } }),
      this.projectModel.findOne({ where: { id: projectId, organizationId: user.organizationId } }),
    ]);
    if (!portfolio) throw new NotFoundException('Portfolio not found');
    if (!project) throw new NotFoundException('Project not found');
    const [link] = await this.linkModel.findOrCreate({
      where: { organizationId: user.organizationId, portfolioId, projectId },
      defaults: {
        organizationId: user.organizationId,
        portfolioId,
        projectId,
        createdBy: user.userId,
        updatedBy: user.userId,
      } as unknown as PortfolioProject,
    });
    return link;
  }

  async getById(user: RequestUser, id: string) {
    const portfolio = await this.portfolioModel.findOne({
      where: { id, organizationId: user.organizationId },
      include: [{ model: Employee, as: 'portfolioManager', attributes: ['id', 'firstName', 'lastName'] }],
    });
    if (!portfolio) throw new NotFoundException('Portfolio not found');

    const [links, objectives, risks] = await Promise.all([
      this.linkModel.findAll({
        where: { organizationId: user.organizationId, portfolioId: id },
        include: [{ model: Project }],
      }),
      this.objectiveModel.findAll({ where: { organizationId: user.organizationId, portfolioId: id } }),
      this.riskModel.findAll({ where: { organizationId: user.organizationId, portfolioId: id } }),
    ]);

    return { ...portfolio.toJSON(), projects: links.map((l) => l.project).filter(Boolean), objectives, risks };
  }

  async getAnalytics(user: RequestUser, id: string) {
    const detail = await this.getById(user, id);
    const projectIds = detail.projects.map((p) => p.id);
    const today = new Date().toISOString().slice(0, 10);

    const [tasks, expenses] = await Promise.all([
      projectIds.length > 0
        ? this.taskModel.findAll({ where: { organizationId: user.organizationId, projectId: projectIds } })
        : Promise.resolve([]),
      projectIds.length > 0
        ? this.expenseModel.findAll({
            where: { organizationId: user.organizationId, projectId: projectIds, status: ['approved', 'paid'] },
          })
        : Promise.resolve([]),
    ]);

    const totalTasks = tasks.length;
    const completedTasks = tasks.filter((t) => Boolean(t.completedAt)).length;
    const overdueTasks = tasks.filter((t) => !t.completedAt && t.dueDate && t.dueDate < today).length;
    const actualSpending = Math.round(expenses.reduce((s, e) => s + Number(e.amount || 0), 0) * 100) / 100;
    const budget = Number(detail.budget || 0);
    const highRisks = detail.risks.filter((r) => r.status !== 'closed' && ['high', 'critical'].includes(r.severity)).length;

    const healthFactors: string[] = [];
    if (overdueTasks > 0) healthFactors.push(`${overdueTasks} overdue task(s) across portfolio projects`);
    if (budget > 0 && actualSpending > budget) healthFactors.push(`Actual spending (${actualSpending}) exceeds budget (${budget})`);
    if (highRisks > 0) healthFactors.push(`${highRisks} open high/critical risk(s)`);

    const healthStatus =
      highRisks > 0 || (budget > 0 && actualSpending > budget) || overdueTasks >= 5
        ? 'at_risk'
        : overdueTasks > 0
          ? 'needs_attention'
          : 'healthy';

    return {
      portfolioId: detail.id,
      portfolioName: detail.name,
      totalProjects: detail.projects.length,
      activeProjects: detail.projects.filter((p) => p.status === 'in_progress').length,
      completedProjects: detail.projects.filter((p) => p.status === 'completed').length,
      portfolioBudget: budget,
      actualSpending,
      totalTasks,
      completedTasks,
      overdueTasks,
      completionPercent: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      healthStatus,
      healthFactors,
      strategicObjectivesCount: detail.objectives.length,
      avgObjectiveProgress:
        detail.objectives.length > 0
          ? Math.round(detail.objectives.reduce((s, o) => s + o.progressPercent, 0) / detail.objectives.length)
          : 0,
    };
  }

  createObjective(user: RequestUser, dto: Record<string, any>) {
    if (!dto.title) throw new BadRequestException('Objective title is required');
    return this.objectiveModel.create({
      organizationId: user.organizationId,
      portfolioId: dto.portfolioId || null,
      scope: dto.scope || 'company',
      title: String(dto.title).trim(),
      description: dto.description || null,
      targetMetric: dto.targetMetric || null,
      progressPercent: Math.min(100, Math.max(0, Number(dto.progressPercent || 0))),
      dueDate: dto.dueDate || null,
      status: dto.status || 'in_progress',
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as StrategicObjective);
  }

  createRisk(user: RequestUser, portfolioId: string, dto: Record<string, any>) {
    if (!dto.title) throw new BadRequestException('Risk title is required');
    return this.riskModel.create({
      organizationId: user.organizationId,
      portfolioId,
      projectId: dto.projectId || null,
      title: String(dto.title).trim(),
      severity: dto.severity || 'medium',
      mitigationPlan: dto.mitigationPlan || null,
      status: dto.status || 'open',
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as PortfolioRisk);
  }
}
