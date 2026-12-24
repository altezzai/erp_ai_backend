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
import { Department } from '../../departments/models/department.model';
import { Project } from '../../projects/models/project.model';

@Table({ tableName: 'employee_goals', underscored: true, paranoid: true })
export class EmployeeGoal extends Model<EmployeeGoal> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  employeeId: string | null;

  @BelongsTo(() => Employee)
  employee: Employee | null;

  @ForeignKey(() => Department)
  @Column({ type: DataType.UUID, allowNull: true })
  departmentId: string | null;

  @BelongsTo(() => Department)
  department: Department | null;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @Default('individual')
  @Column({
    type: DataType.ENUM('individual', 'team', 'department', 'project', 'development'),
    allowNull: false,
  })
  goalType: 'individual' | 'team' | 'department' | 'project' | 'development';

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Default('medium')
  @Column({ type: DataType.ENUM('low', 'medium', 'high', 'critical'), allowNull: false })
  priority: 'low' | 'medium' | 'high' | 'critical';

  @Default('numeric')
  @Column({ type: DataType.ENUM('numeric', 'percentage', 'qualitative'), allowNull: false })
  measurementMethod: 'numeric' | 'percentage' | 'qualitative';

  @Default(100)
  @Column({ type: DataType.FLOAT, allowNull: false })
  targetValue: number;

  @Default(0)
  @Column({ type: DataType.FLOAT, allowNull: false })
  currentValue: number;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  progressPercent: number;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  startDate: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  dueDate: string | null;

  @Default('not_started')
  @Column({
    type: DataType.ENUM('not_started', 'in_progress', 'at_risk', 'completed', 'cancelled'),
    allowNull: false,
  })
  status: 'not_started' | 'in_progress' | 'at_risk' | 'completed' | 'cancelled';

  @Column({ type: DataType.UUID, allowNull: true })
  ownerUserId: string | null;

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
