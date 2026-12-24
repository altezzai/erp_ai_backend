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

export type TimesheetStatus = 'draft' | 'submitted' | 'approved' | 'rejected';

@Table({ tableName: 'timesheets', underscored: true })
export class Timesheet extends Model<Timesheet> {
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

  @Column({ type: DataType.DATEONLY, allowNull: false })
  periodStart: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  periodEnd: string;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  totalMinutes: number;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  billableMinutes: number;

  @Default('draft')
  @Column({ type: DataType.ENUM('draft', 'submitted', 'approved', 'rejected'), allowNull: false })
  status: TimesheetStatus;

  @Column({ type: DataType.DATE, allowNull: true })
  submittedAt: Date | null;

  @Column({ type: DataType.UUID, allowNull: true })
  reviewedBy: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  reviewedAt: Date | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  reviewNote: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
