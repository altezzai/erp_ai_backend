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
import { User } from '../../users/models/user.model';

@Table({
  tableName: 'activity_logs',
  underscored: true,
  updatedAt: false,
})
export class ActivityLog extends Model<ActivityLog> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true })
  actorUserId: string | null;

  @BelongsTo(() => User, 'actorUserId')
  actor: User | null;

  @Column({ type: DataType.STRING(60), allowNull: false })
  entityType: string;

  @Column({ type: DataType.UUID, allowNull: true })
  entityId: string | null;

  @Column({ type: DataType.STRING(60), allowNull: false })
  action: string;

  @Column({ type: DataType.STRING(500), allowNull: false })
  summary: string;

  @Column({ type: DataType.JSON, allowNull: true })
  metadata: Record<string, unknown> | null;

  @Column({ type: DataType.STRING(64), allowNull: true })
  ipAddress: string | null;

  @CreatedAt
  createdAt: Date;
}
