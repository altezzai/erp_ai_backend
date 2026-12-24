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
import { Sprint } from './sprint.model';
import { Task } from '../../tasks/models/task.model';

@Table({ tableName: 'sprint_tasks', underscored: true })
export class SprintTask extends Model<SprintTask> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Sprint)
  @Column({ type: DataType.UUID, allowNull: false })
  sprintId: string;

  @BelongsTo(() => Sprint)
  sprint: Sprint;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: false })
  taskId: string;

  @BelongsTo(() => Task)
  task: Task;

  @Default(1000)
  @Column({ type: DataType.DOUBLE, allowNull: false })
  rankOrder: number;

  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, allowNull: false })
  addedAt: Date;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  completedInSprint: boolean;

  @Column({ type: DataType.FLOAT, allowNull: true })
  storyPointsSnapshot: number | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
