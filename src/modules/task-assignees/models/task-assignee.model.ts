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
import { Task } from '../../tasks/models/task.model';
import { Employee } from '../../employees/models/employee.model';

@Table({ tableName: 'task_assignees', underscored: true })
export class TaskAssignee extends Model<TaskAssignee> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: false })
  taskId: string;

  @BelongsTo(() => Task)
  task: Task;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false })
  employeeId: string;

  @BelongsTo(() => Employee)
  employee: Employee;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isPrimary: boolean;

  @Column({ type: DataType.UUID, allowNull: true })
  assignedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
