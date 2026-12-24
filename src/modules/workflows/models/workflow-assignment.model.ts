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
import { Workflow } from './workflow.model';
import { Project } from '../../projects/models/project.model';
import { TaskType } from '../../task-types/models/task-type.model';

@Table({ tableName: 'workflow_assignments', underscored: true })
export class WorkflowAssignment extends Model<WorkflowAssignment> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Workflow)
  @Column({ type: DataType.UUID, allowNull: false })
  workflowId: string;

  @BelongsTo(() => Workflow)
  workflow: Workflow;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: false })
  projectId: string;

  @ForeignKey(() => TaskType)
  @Column({ type: DataType.UUID, allowNull: true })
  taskTypeId: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
