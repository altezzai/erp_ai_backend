import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  HasMany,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { ProjectCategory } from '../../project-categories/models/project-category.model';
import { Employee } from '../../employees/models/employee.model';
import { Department } from '../../departments/models/department.model';
import { Team } from '../../teams/models/team.model';
import { ProjectMember } from '../../project-members/models/project-member.model';
import { ProjectMilestone } from '../../project-milestones/models/project-milestone.model';

export type ProjectStatus =
  | 'planning'
  | 'not_started'
  | 'in_progress'
  | 'on_hold'
  | 'under_review'
  | 'completed'
  | 'cancelled'
  | 'archived';

export type PriorityLevel = 'lowest' | 'low' | 'medium' | 'high' | 'highest';
export type ProjectVisibility = 'organization' | 'private' | 'team';

@Table({ tableName: 'projects', underscored: true, paranoid: true })
export class Project extends Model<Project> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @BelongsTo(() => Organization)
  organization: Organization;

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(16), allowNull: false })
  projectKey: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Column({ type: DataType.STRING(500), allowNull: true })
  logoUrl: string | null;

  @ForeignKey(() => ProjectCategory)
  @Column({ type: DataType.UUID, allowNull: true })
  categoryId: string | null;

  @BelongsTo(() => ProjectCategory)
  category: ProjectCategory | null;

  @Default('Software Development')
  @Column({ type: DataType.STRING(60), allowNull: false })
  projectType: string;

  @Default('medium')
  @Column({ type: DataType.ENUM('lowest', 'low', 'medium', 'high', 'highest'), allowNull: false })
  priority: PriorityLevel;

  @Default('planning')
  @Column({
    type: DataType.ENUM(
      'planning',
      'not_started',
      'in_progress',
      'on_hold',
      'under_review',
      'completed',
      'cancelled',
      'archived',
    ),
    allowNull: false,
  })
  status: ProjectStatus;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  startDate: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  endDate: string | null;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  projectManagerId: string | null;

  @BelongsTo(() => Employee, 'projectManagerId')
  projectManager: Employee | null;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  projectLeadId: string | null;

  @BelongsTo(() => Employee, 'projectLeadId')
  projectLead: Employee | null;

  @ForeignKey(() => Department)
  @Column({ type: DataType.UUID, allowNull: true })
  departmentId: string | null;

  @BelongsTo(() => Department)
  department: Department | null;

  @ForeignKey(() => Team)
  @Column({ type: DataType.UUID, allowNull: true })
  teamId: string | null;

  @BelongsTo(() => Team)
  team: Team | null;

  @Column({ type: DataType.UUID, allowNull: true })
  branchId: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  customerId: string | null;

  @Default('organization')
  @Column({ type: DataType.ENUM('organization', 'private', 'team'), allowNull: false })
  visibility: ProjectVisibility;

  @Column({ type: DataType.DECIMAL(14, 2), allowNull: true })
  budget: number | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  goals: string | null;

  @Default(100)
  @Column({ type: DataType.INTEGER, allowNull: false })
  nextTaskSequence: number;

  @Column({ type: DataType.DATE, allowNull: true })
  archivedAt: Date | null;

  @HasMany(() => ProjectMember)
  members: ProjectMember[];

  @HasMany(() => ProjectMilestone)
  milestones: ProjectMilestone[];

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
