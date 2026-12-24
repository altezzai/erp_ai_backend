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

@Table({ tableName: 'branches', underscored: true, paranoid: true })
export class Branch extends Model<Branch> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(40), allowNull: false })
  code: string;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  managerEmployeeId: string | null;

  @BelongsTo(() => Employee, 'managerEmployeeId')
  manager: Employee | null;

  @Column({ type: DataType.STRING(150), allowNull: true })
  email: string | null;

  @Column({ type: DataType.STRING(40), allowNull: true })
  phone: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  address: string | null;

  @Column({ type: DataType.STRING(100), allowNull: true })
  city: string | null;

  @Column({ type: DataType.STRING(100), allowNull: true })
  country: string | null;

  @Default('UTC')
  @Column({ type: DataType.STRING(80), allowNull: false })
  timezone: string;

  @Column({ type: DataType.JSON, allowNull: true })
  workingHours: { start: string; end: string } | null;

  @Column({ type: DataType.JSON, allowNull: true })
  holidayCalendar: Array<{ date: string; name: string }> | null;

  @Column({ type: DataType.JSON, allowNull: true })
  settings: Record<string, unknown> | null;

  @Default('active')
  @Column({ type: DataType.ENUM('active', 'inactive'), allowNull: false })
  status: 'active' | 'inactive';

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

@Table({ tableName: 'branch_members', underscored: true })
export class BranchMember extends Model<BranchMember> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Branch)
  @Column({ type: DataType.UUID, allowNull: false })
  branchId: string;

  @BelongsTo(() => Branch)
  branch: Branch;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false })
  employeeId: string;

  @BelongsTo(() => Employee)
  employee: Employee;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isPrimary: boolean;

  @Default('member')
  @Column({ type: DataType.ENUM('member', 'manager', 'viewer'), allowNull: false })
  accessLevel: 'member' | 'manager' | 'viewer';

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
