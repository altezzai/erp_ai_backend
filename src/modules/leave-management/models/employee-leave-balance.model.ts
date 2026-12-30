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

@Table({ tableName: 'employee_leave_balances', underscored: true })
export class EmployeeLeaveBalance extends Model<EmployeeLeaveBalance> {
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

  @ForeignKey(() => LeaveType)
  @Column({ type: DataType.UUID, allowNull: false })
  leaveTypeId: string;

  @BelongsTo(() => LeaveType)
  leaveType: LeaveType;

  @Column({ type: DataType.INTEGER, allowNull: false })
  year: number;

  @Default(0)
  @Column({ type: DataType.FLOAT, allowNull: false })
  allocatedDays: number;

  @Default(0)
  @Column({ type: DataType.FLOAT, allowNull: false })
  usedDays: number;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
