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

@Table({ tableName: 'weekly_hour_targets', underscored: true })
export class WeeklyHourTarget extends Model<WeeklyHourTarget> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  weekStartDate: string;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  employeeId: string | null;

  @BelongsTo(() => Employee, 'employeeId')
  employee: Employee | null;

  @Column({ type: DataType.FLOAT, allowNull: false })
  targetHours: number;

  @Column({ type: DataType.STRING(255), allowNull: true })
  reason: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
