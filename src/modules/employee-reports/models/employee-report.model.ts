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

@Table({ tableName: 'employee_reports', underscored: true })
export class EmployeeReport extends Model<EmployeeReport> {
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

  @Default('daily')
  @Column({ type: DataType.ENUM('daily', 'weekly'), allowNull: false })
  reportType: 'daily' | 'weekly';

  @Column({ type: DataType.DATEONLY, allowNull: false })
  reportDate: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  completedSummary: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  inProgressSummary: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  pendingSummary: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  blockersSummary: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  nextPlanSummary: string | null;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  linkedTaskIds: string[];

  @Default('submitted')
  @Column({
    type: DataType.ENUM('draft', 'submitted', 'reviewed', 'changes_requested'),
    allowNull: false,
  })
  status: 'draft' | 'submitted' | 'reviewed' | 'changes_requested';

  @Column({ type: DataType.UUID, allowNull: true })
  reviewedBy: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  reviewedAt: Date | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  managerFeedback: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
