import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  CreatedAt,
} from 'sequelize-typescript';
import { User } from '../../users/models/user.model';
import { Organization } from '../../organizations/models/organization.model';

@Table({
  tableName: 'login_histories',
  underscored: true,
  updatedAt: false,
})
export class LoginHistory extends Model<LoginHistory> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true })
  userId: string | null;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: true })
  organizationId: string | null;

  @Column({ type: DataType.STRING(150), allowNull: false })
  email: string;

  @Column({ type: DataType.ENUM('success', 'failed'), allowNull: false })
  status: 'success' | 'failed';

  @Column({ type: DataType.STRING(255), allowNull: true })
  failureReason: string | null;

  @Column({ type: DataType.STRING(64), allowNull: true })
  ipAddress: string | null;

  @Column({ type: DataType.STRING(500), allowNull: true })
  userAgent: string | null;

  @CreatedAt
  createdAt: Date;
}
