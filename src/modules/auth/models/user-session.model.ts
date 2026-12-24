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
import { User } from '../../users/models/user.model';
import { Organization } from '../../organizations/models/organization.model';

@Table({
  tableName: 'user_sessions',
  underscored: true,
})
export class UserSession extends Model<UserSession> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @BelongsTo(() => User)
  user: User;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  refreshTokenHash: string;

  @Column({ type: DataType.UUID, allowNull: false })
  tokenFamily: string;

  @Column({ type: DataType.STRING(64), allowNull: true })
  ipAddress: string | null;

  @Column({ type: DataType.STRING(500), allowNull: true })
  userAgent: string | null;

  @Column({ type: DataType.DATE, allowNull: false })
  expiresAt: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  revokedAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  lastUsedAt: Date | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
