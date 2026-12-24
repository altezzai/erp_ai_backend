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
import { TaskChecklist } from './task-checklist.model';

@Table({ tableName: 'task_checklist_items', underscored: true })
export class TaskChecklistItem extends Model<TaskChecklistItem> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => TaskChecklist)
  @Column({ type: DataType.UUID, allowNull: false })
  checklistId: string;

  @BelongsTo(() => TaskChecklist)
  checklist: TaskChecklist;

  @Column({ type: DataType.STRING(255), allowNull: false })
  title: string;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isCompleted: boolean;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  sortOrder: number;

  @Column({ type: DataType.UUID, allowNull: true })
  completedBy: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  completedAt: Date | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
