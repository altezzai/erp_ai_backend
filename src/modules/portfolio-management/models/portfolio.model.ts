import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Employee } from '../../employees/models/employee.model';
import { Project } from '../../projects/models/project.model';

@Table({ tableName: 'project_portfolios', underscored: true, paranoid: true })
export class ProjectPortfolio extends Model<ProjectPortfolio> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(180), allowNull: false })
  name: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  portfolioManagerId: string | null;

  @BelongsTo(() => Employee, 'portfolioManagerId')
  portfolioManager: Employee | null;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  budget: number;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  startDate: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  endDate: string | null;

  @Default('active')
  @Column({ type: DataType.ENUM('planning', 'active', 'on_hold', 'completed', 'archived'), allowNull: false })
  status: 'planning' | 'active' | 'on_hold' | 'completed' | 'archived';

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @DeletedAt
  deletedAt: Date | null;
}

@Table({ tableName: 'portfolio_projects', underscored: true })
export class PortfolioProject extends Model<PortfolioProject> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => ProjectPortfolio)
  @Column({ type: DataType.UUID, allowNull: false })
  portfolioId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: false })
  projectId: string;

  @BelongsTo(() => Project)
  project: Project;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'strategic_objectives', underscored: true })
export class StrategicObjective extends Model<StrategicObjective> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => ProjectPortfolio)
  @Column({ type: DataType.UUID, allowNull: true })
  portfolioId: string | null;

  @Default('company')
  @Column({ type: DataType.ENUM('company', 'department', 'portfolio', 'project'), allowNull: false })
  scope: 'company' | 'department' | 'portfolio' | 'project';

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Column({ type: DataType.STRING(120), allowNull: true })
  targetMetric: string | null;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  progressPercent: number;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  dueDate: string | null;

  @Default('in_progress')
  @Column({ type: DataType.ENUM('not_started', 'in_progress', 'at_risk', 'completed'), allowNull: false })
  status: 'not_started' | 'in_progress' | 'at_risk' | 'completed';

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'portfolio_risks', underscored: true })
export class PortfolioRisk extends Model<PortfolioRisk> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => ProjectPortfolio)
  @Column({ type: DataType.UUID, allowNull: false })
  portfolioId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @Default('medium')
  @Column({ type: DataType.ENUM('low', 'medium', 'high', 'critical'), allowNull: false })
  severity: 'low' | 'medium' | 'high' | 'critical';

  @Column({ type: DataType.TEXT, allowNull: true })
  mitigationPlan: string | null;

  @Default('open')
  @Column({ type: DataType.ENUM('open', 'mitigating', 'closed'), allowNull: false })
  status: 'open' | 'mitigating' | 'closed';

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
