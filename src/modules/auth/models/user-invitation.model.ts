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
import { Organization } from '../../organizations/models/organization.model';
import { Employee } from '../../employees/models/employee.model';
import { Role } from '../../roles/models/role.model';

@Table({
  tableName: 'user_invitations',
  underscored: true,
})
export class UserInvitation extends Model<UserInvitation> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(150), allowNull: false })
  email: string;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  employeeId: string | null;

  @BelongsTo(() => Employee)
  employee: Employee | null;

  @ForeignKey(() => Role)
  @Column({ type: DataType.UUID, allowNull: true })
  roleId: string | null;

  @BelongsTo(() => Role)
  role: Role | null;

  @Column({ type: DataType.STRING(255), allowNull: false })
  tokenHash: string;

  @Column({ type: DataType.DATE, allowNull: false })
  expiresAt: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  acceptedAt: Date | null;

  @Default('pending')
  @Column({ type: DataType.ENUM('pending', 'accepted', 'expired', 'revoked'), allowNull: false })
  status: 'pending' | 'accepted' | 'expired' | 'revoked';

  @Column({ type: DataType.UUID, allowNull: true })
  invitedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
