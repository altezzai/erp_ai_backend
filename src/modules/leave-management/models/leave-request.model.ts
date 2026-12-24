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
import { LeaveType } from './leave-type.model';

@Table({ tableName: 'leave_requests', underscored: true })
export class LeaveRequest extends Model<LeaveRequest> {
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

  @ForeignKey(() => LeaveType)
  @Column({ type: DataType.UUID, allowNull: false })
  leaveTypeId: string;

  @BelongsTo(() => LeaveType)
  leaveType: LeaveType;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  startDate: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  endDate: string;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isHalfDay: boolean;

  @Default(1)
  @Column({ type: DataType.FLOAT, allowNull: false })
  totalDays: number;

  @Column({ type: DataType.TEXT, allowNull: false })
  reason: string;

  @Default('pending')
  @Column({ type: DataType.ENUM('pending', 'approved', 'rejected', 'cancelled'), allowNull: false })
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';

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
