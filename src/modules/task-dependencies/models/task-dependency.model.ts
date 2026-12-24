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

export type TaskLinkType =
  | 'blocks'
  | 'blocked_by'
  | 'relates_to'
  | 'duplicates'
  | 'is_duplicated_by'
  | 'depends_on'
  | 'parent_of'
  | 'child_of';

@Table({ tableName: 'task_dependencies', underscored: true })
export class TaskDependency extends Model<TaskDependency> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: false })
  sourceTaskId: string;

  @BelongsTo(() => Task, 'sourceTaskId')
  sourceTask: Task;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: false })
  targetTaskId: string;

  @BelongsTo(() => Task, 'targetTaskId')
  targetTask: Task;

  @Default('relates_to')
  @Column({
    type: DataType.ENUM(
      'blocks',
      'blocked_by',
      'relates_to',
      'duplicates',
      'is_duplicated_by',
      'depends_on',
      'parent_of',
      'child_of',
    ),
    allowNull: false,
  })
  linkType: TaskLinkType;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
