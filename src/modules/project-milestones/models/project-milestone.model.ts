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
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Project } from '../../projects/models/project.model';
import { Employee } from '../../employees/models/employee.model';

export type MilestoneStatus = 'upcoming' | 'in_progress' | 'completed' | 'delayed';

@Table({ tableName: 'project_milestones', underscored: true, paranoid: true })
export class ProjectMilestone extends Model<ProjectMilestone> {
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

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  startDate: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  dueDate: string | null;

  @Default('upcoming')
  @Column({ type: DataType.ENUM('upcoming', 'in_progress', 'completed', 'delayed'), allowNull: false })
  status: MilestoneStatus;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  ownerEmployeeId: string | null;

  @BelongsTo(() => Employee, 'ownerEmployeeId')
  owner: Employee | null;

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
