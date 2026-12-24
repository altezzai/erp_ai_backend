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
import { Task } from '../../tasks/models/task.model';
import { TaskLabel } from './task-label.model';

@Table({ tableName: 'task_label_assignments', underscored: true })
export class TaskLabelAssignment extends Model<TaskLabelAssignment> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: false })
  taskId: string;

  @ForeignKey(() => TaskLabel)
  @Column({ type: DataType.UUID, allowNull: false })
  labelId: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
