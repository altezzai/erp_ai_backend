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
import { TaskStatus } from '../../task-types/models/task-status.model';

@Table({ tableName: 'workflow_transitions', underscored: true })
export class WorkflowTransition extends Model<WorkflowTransition> {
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

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string;

  @ForeignKey(() => TaskStatus)
  @Column({ type: DataType.UUID, allowNull: false })
  fromStatusId: string;

  @BelongsTo(() => TaskStatus, 'fromStatusId')
  fromStatus: TaskStatus;

  @ForeignKey(() => TaskStatus)
  @Column({ type: DataType.UUID, allowNull: false })
  toStatusId: string;

  @BelongsTo(() => TaskStatus, 'toStatusId')
  toStatus: TaskStatus;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  allowedRoleSlugs: string[];

  @Column({ type: DataType.STRING(80), allowNull: true })
  requiredPermission: string | null;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  requireComment: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  requireApproval: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
