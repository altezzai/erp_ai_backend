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
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Project } from '../../projects/models/project.model';
import { Task } from '../../tasks/models/task.model';
import { User } from '../../users/models/user.model';

@Table({ tableName: 'project_activities', underscored: true, updatedAt: false })
export class ProjectActivity extends Model<ProjectActivity> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: false })
  projectId: string;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: true })
  taskId: string | null;

  @BelongsTo(() => Task, 'taskId')
  task: Task | null;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true })
  userId: string | null;

  @BelongsTo(() => User, 'userId')
  user: User | null;

  @Column({ type: DataType.STRING(60), allowNull: false })
  activityType: string;

  @Column({ type: DataType.STRING(500), allowNull: false })
  summary: string;

  @Column({ type: DataType.JSON, allowNull: true })
  metadata: Record<string, unknown> | null;

  @CreatedAt
  createdAt: Date;
}
