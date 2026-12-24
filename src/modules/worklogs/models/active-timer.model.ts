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
import { Project } from '../../projects/models/project.model';
import { Task } from '../../tasks/models/task.model';
import { Employee } from '../../employees/models/employee.model';

@Table({ tableName: 'active_timers', underscored: true })
export class ActiveTimer extends Model<ActiveTimer> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: false })
  projectId: string;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: false })
  taskId: string;

  @BelongsTo(() => Task)
  task: Task;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false, unique: true })
  employeeId: string;

  @BelongsTo(() => Employee)
  employee: Employee;

  @Column({ type: DataType.DATE, allowNull: false })
  startedAt: Date;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isBillable: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
