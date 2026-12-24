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
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Employee } from '../../employees/models/employee.model';
import { Project } from '../../projects/models/project.model';

@Table({ tableName: 'expense_categories', underscored: true })
export class ExpenseCategory extends Model<ExpenseCategory> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(40), allowNull: false })
  code: string;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isActive: boolean;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'expense_requests', underscored: true })
export class ExpenseRequest extends Model<ExpenseRequest> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false })
  employeeId: string;

  @BelongsTo(() => Employee)
  employee: Employee;

  @ForeignKey(() => ExpenseCategory)
  @Column({ type: DataType.UUID, allowNull: true })
  categoryId: string | null;

  @Column({ type: DataType.STRING(100), allowNull: false })
  categoryName: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @BelongsTo(() => Project)
  project: Project | null;

  @Column({ type: DataType.STRING(80), allowNull: true })
  costCenter: string | null;

  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  amount: number;

  @Default('USD')
  @Column({ type: DataType.STRING(10), allowNull: false })
  currency: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  expenseDate: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Column({ type: DataType.STRING(500), allowNull: true })
  receiptUrl: string | null;

  @Default('submitted')
  @Column({
    type: DataType.ENUM('draft', 'submitted', 'under_review', 'approved', 'rejected', 'paid'),
    allowNull: false,
  })
  status: 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'paid';

  @Column({ type: DataType.UUID, allowNull: true })
  reviewedBy: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  reviewedAt: Date | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  reviewNote: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'employee_cost_rates', underscored: true })
export class EmployeeCostRate extends Model<EmployeeCostRate> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false })
  employeeId: string;

  @BelongsTo(() => Employee)
  employee: Employee;

  @Column({ type: DataType.DECIMAL(12, 2), allowNull: false })
  hourlyCostRate: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(12, 2), allowNull: false })
  billableHourlyRate: number;

  @Default('USD')
  @Column({ type: DataType.STRING(10), allowNull: false })
  currency: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  effectiveFrom: string;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
