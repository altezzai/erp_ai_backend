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
import { Team } from './team.model';
import { Employee } from '../../employees/models/employee.model';

@Table({
  tableName: 'team_members',
  underscored: true,
})
export class TeamMember extends Model<TeamMember> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Team)
  @Column({ type: DataType.UUID, allowNull: false })
  teamId: string;

  @BelongsTo(() => Team)
  team: Team;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false })
  employeeId: string;

  @BelongsTo(() => Employee)
  employee: Employee;

  @Default('member')
  @Column({ type: DataType.STRING(60), allowNull: false })
  roleInTeam: string;

  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, allowNull: false })
  joinedAt: Date;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
