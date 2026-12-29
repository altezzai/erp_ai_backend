import {
  BelongsTo,
  Column,
  CreatedAt,
  DataType,
  Default,
  ForeignKey,
  Model,
  PrimaryKey,
  Table,
  UpdatedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { User } from '../../users/models/user.model';
import { Task } from './task.model';

export type TaskReminderType = 'manual' | 'due_today';

@Table({ tableName: 'task_reminders', underscored: true })
export class TaskReminder extends Model<TaskReminder> {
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

  @Column({ type: DataType.ENUM('manual', 'due_today'), allowNull: false })
  reminderType: TaskReminderType;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  reminderDate: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true })
  sentByUserId: string | null;

  @BelongsTo(() => User, 'sentByUserId')
  sentBy: User | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  message: string | null;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  recipientEmails: string[];

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  recipientCount: number;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  emailsSentCount: number;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  emailsFailedCount: number;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
