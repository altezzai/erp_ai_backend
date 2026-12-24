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
import { Project } from '../../projects/models/project.model';
import { Employee } from '../../employees/models/employee.model';

export type ProjectMemberRole =
  | 'project_manager'
  | 'project_lead'
  | 'developer'
  | 'designer'
  | 'tester'
  | 'contributor'
  | 'viewer';

@Table({ tableName: 'project_members', underscored: true })
export class ProjectMember extends Model<ProjectMember> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: false })
  projectId: string;

  @BelongsTo(() => Project)
  project: Project;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false })
  employeeId: string;

  @BelongsTo(() => Employee)
  employee: Employee;

  @Default('contributor')
  @Column({
    type: DataType.ENUM(
      'project_manager',
      'project_lead',
      'developer',
      'designer',
      'tester',
      'contributor',
      'viewer',
    ),
    allowNull: false,
  })
  projectRole: ProjectMemberRole;

  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, allowNull: false })
  joinedAt: Date;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
