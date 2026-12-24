import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  HasMany,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Task } from './task.model';
import { TaskChecklistItem } from './task-checklist-item.model';

@Table({ tableName: 'task_checklists', underscored: true })
export class TaskChecklist extends Model<TaskChecklist> {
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

  @Default('Checklist')
  @Column({ type: DataType.STRING(150), allowNull: false })
  title: string;

  @HasMany(() => TaskChecklistItem)
  items: TaskChecklistItem[];

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
