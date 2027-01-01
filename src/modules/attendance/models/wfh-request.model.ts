import {
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { Employee } from '../../employees/models/employee.model';
import { Organization } from '../../organizations/models/organization.model';
import { User } from '../../users/models/user.model';

export type WfhRequestStatus = 'pending' | 'approved' | 'rejected';

@Table({ tableName: 'wfh_requests', underscored: true })
export class WfhRequest extends Model<WfhRequest> {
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

  @BelongsTo(() => Employee, 'employeeId')
  employee: Employee;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  startDate: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  endDate: string;

  @Default(1)
  @Column({ type: DataType.FLOAT, allowNull: false })
  totalDays: number;

  @Column({ type: DataType.TEXT, allowNull: false })
  reason: string;

  @Default('pending')
  @Column({
    type: DataType.ENUM('pending', 'approved', 'rejected'),
    allowNull: false,
  })
  status: WfhRequestStatus;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true })
  reviewedBy: string | null;

  @BelongsTo(() => User, 'reviewedBy')
  reviewer: User | null;

  @Column({ type: DataType.DATE, allowNull: true })
  reviewedAt: Date | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  reviewNote: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
