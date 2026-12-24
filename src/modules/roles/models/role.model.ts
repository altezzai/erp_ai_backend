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
import { Permission } from '../../permissions/models/permission.model';
import { RolePermission } from '../../permissions/models/role-permission.model';
import { User } from '../../users/models/user.model';
import { UserRole } from './user-role.model';

@Table({
  tableName: 'roles',
  underscored: true,
  paranoid: true,
})
export class Role extends Model<Role> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @BelongsTo(() => Organization)
  organization: Organization;

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  slug: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isSystem: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isSuperAdmin: boolean;

  @Default('active')
  @Column({ type: DataType.ENUM('active', 'inactive'), allowNull: false })
  status: 'active' | 'inactive';

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @BelongsToMany(() => Permission, () => RolePermission)
  permissions: Permission[];

  @BelongsToMany(() => User, () => UserRole)
  users: User[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @DeletedAt
  deletedAt: Date | null;
}
