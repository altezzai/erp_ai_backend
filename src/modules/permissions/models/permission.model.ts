import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  BelongsToMany,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { Role } from '../../roles/models/role.model';
import { RolePermission } from './role-permission.model';

@Table({
  tableName: 'permissions',
  underscored: true,
})
export class Permission extends Model<Permission> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  module: string;

  @Column({ type: DataType.STRING(40), allowNull: false })
  action: string;

  @Column({ type: DataType.STRING(120), allowNull: false, unique: true })
  key: string;

  @Column({ type: DataType.STRING(255), allowNull: true })
  description: string | null;

  @BelongsToMany(() => Role, () => RolePermission)
  roles: Role[];

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
