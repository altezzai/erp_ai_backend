import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  BelongsToMany,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Role } from '../../roles/models/role.model';
import { UserRole } from '../../roles/models/user-role.model';

@Table({
  tableName: 'users',
  underscored: true,
  paranoid: true,
})
export class User extends Model<User> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @BelongsTo(() => Organization)
  organization: Organization;

  @Column({ type: DataType.STRING(150), allowNull: false, unique: true })
  email: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  passwordHash: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  firstName: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  lastName: string;

  @Column({ type: DataType.STRING(500), allowNull: true })
  avatarUrl: string | null;

  @Column({ type: DataType.STRING(40), allowNull: true })
  phone: string | null;

  @Default('active')
  @Column({ type: DataType.ENUM('active', 'inactive', 'pending'), allowNull: false })
  status: 'active' | 'inactive' | 'pending';

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isEmailVerified: boolean;

  @Column({ type: DataType.DATE, allowNull: true })
  lastLoginAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  passwordChangedAt: Date | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @BelongsToMany(() => Role, () => UserRole)
  roles: Role[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @DeletedAt
  deletedAt: Date | null;
}
