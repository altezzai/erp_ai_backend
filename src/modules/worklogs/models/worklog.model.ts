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
import { Project } from '../../projects/models/project.model';
import { Task } from '../../tasks/models/task.model';
import { Employee } from '../../employees/models/employee.model';

@Table({ tableName: 'worklogs', underscored: true, paranoid: true })
export class Worklog extends Model<Worklog> {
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

  @BelongsTo(() => Project)
  project: Project;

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

  @Column({ type: DataType.DATEONLY, allowNull: false })
  workDate: string;

  @Column({ type: DataType.DATE, allowNull: true })
  startTime: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  endTime: Date | null;

  @Column({ type: DataType.INTEGER, allowNull: false })
  durationMinutes: number;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isBillable: boolean;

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
