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
import { TaskComment } from '../../task-comments/models/task-comment.model';
import { User } from '../../users/models/user.model';

@Table({ tableName: 'task_attachments', underscored: true, paranoid: true })
export class TaskAttachment extends Model<TaskAttachment> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: true })
  taskId: string | null;

  @ForeignKey(() => TaskComment)
  @Column({ type: DataType.UUID, allowNull: true })
  commentId: string | null;

  @Column({ type: DataType.STRING(255), allowNull: false })
  originalName: string;

  @Column({ type: DataType.STRING(500), allowNull: false })
  storageKey: string;

  @Default('local')
  @Column({ type: DataType.STRING(30), allowNull: false })
  storageProvider: string;

  @Column({ type: DataType.STRING(120), allowNull: false })
  mimeType: string;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  fileSize: number;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  uploadedBy: string;

  @BelongsTo(() => User, 'uploadedBy')
  uploader: User;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @DeletedAt
  deletedAt: Date | null;
}
