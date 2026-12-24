import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  HasMany,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Employee } from '../../employees/models/employee.model';

@Table({
  tableName: 'departments',
  underscored: true,
  paranoid: true,
})
export class Department extends Model<Department> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @BelongsTo(() => Organization)
  organization: Organization;

  @Column({ type: DataType.STRING(120), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(50), allowNull: false })
  code: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @ForeignKey(() => Department)
  @Column({ type: DataType.UUID, allowNull: true })
  parentDepartmentId: string | null;

  @BelongsTo(() => Department, 'parentDepartmentId')
  parentDepartment: Department | null;

  @HasMany(() => Department, 'parentDepartmentId')
  subDepartments: Department[];

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  headEmployeeId: string | null;

  @BelongsTo(() => Employee, 'headEmployeeId')
  headEmployee: Employee | null;

  @HasMany(() => Employee, 'departmentId')
  employees: Employee[];

  @Column({ type: DataType.UUID, allowNull: true })
  branchId: string | null;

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
