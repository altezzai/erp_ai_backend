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
import { Department } from '../../departments/models/department.model';
import { Employee } from '../../employees/models/employee.model';
import { TeamMember } from './team-member.model';

@Table({
  tableName: 'teams',
  underscored: true,
  paranoid: true,
})
export class Team extends Model<Team> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @BelongsTo(() => Organization)
  organization: Organization;

  @Column({ type: DataType.STRING(120), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(50), allowNull: false })
  code: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @ForeignKey(() => Department)
  @Column({ type: DataType.UUID, allowNull: true })
  departmentId: string | null;

  @BelongsTo(() => Department)
  department: Department | null;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  leaderEmployeeId: string | null;

  @BelongsTo(() => Employee, 'leaderEmployeeId')
  leader: Employee | null;

  @BelongsToMany(() => Employee, () => TeamMember)
  members: Employee[];

  @Default('active')
  @Column({ type: DataType.ENUM('active', 'inactive'), allowNull: false })
  status: 'active' | 'inactive';

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @DeletedAt
  deletedAt: Date | null;
}
