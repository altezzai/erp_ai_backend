import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';

export type StatusCategory = 'todo' | 'in_progress' | 'review' | 'done' | 'blocked' | 'cancelled';

@Table({ tableName: 'task_statuses', underscored: true })
export class TaskStatus extends Model<TaskStatus> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(80), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(80), allowNull: false })
  slug: string;

  @Default('todo')
  @Column({
    type: DataType.ENUM('todo', 'in_progress', 'review', 'done', 'blocked', 'cancelled'),
    allowNull: false,
  })
  category: StatusCategory;

  @Default('#788096')
  @Column({ type: DataType.STRING(20), allowNull: false })
  color: string;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  sortOrder: number;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isDefault: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isClosed: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
