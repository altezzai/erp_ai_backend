import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  HasMany,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Task } from '../../tasks/models/task.model';
import { User } from '../../users/models/user.model';
import { CommentReaction } from './comment-reaction.model';

@Table({ tableName: 'task_comments', underscored: true, paranoid: true })
export class TaskComment extends Model<TaskComment> {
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

  @ForeignKey(() => TaskComment)
  @Column({ type: DataType.UUID, allowNull: true })
  parentCommentId: string | null;

  @HasMany(() => TaskComment, 'parentCommentId')
  replies: TaskComment[];

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  authorUserId: string;

  @BelongsTo(() => User, 'authorUserId')
  author: User;

  @Column({ type: DataType.TEXT, allowNull: false })
  body: string;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  mentionedUserIds: string[];

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isEdited: boolean;

  @HasMany(() => CommentReaction)
  reactions: CommentReaction[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @DeletedAt
  deletedAt: Date | null;
}
