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
import { Board } from '../../boards/models/board.model';
import { Task } from '../../tasks/models/task.model';

@Table({ tableName: 'backlog_items', underscored: true })
export class BacklogItem extends Model<BacklogItem> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Board)
  @Column({ type: DataType.UUID, allowNull: false })
  boardId: string;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: false })
  taskId: string;

  @BelongsTo(() => Task)
  task: Task;

  @Default(1000)
  @Column({ type: DataType.DOUBLE, allowNull: false })
  rankOrder: number;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
