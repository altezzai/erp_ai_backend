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
import { Organization } from '../../organizations/models/organization.model';
import { User } from '../../users/models/user.model';

@Table({
  tableName: 'notifications',
  underscored: true,
})
export class Notification extends Model<Notification> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @Column({ type: DataType.STRING(150), allowNull: false })
  title: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  message: string;

  @Default('info')
  @Column({ type: DataType.ENUM('info', 'success', 'warning', 'danger'), allowNull: false })
  type: 'info' | 'success' | 'warning' | 'danger';

  @Column({ type: DataType.STRING(255), allowNull: true })
  link: string | null;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isRead: boolean;

  @Column({ type: DataType.DATE, allowNull: true })
  readAt: Date | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
