import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';

export interface AutomationCondition {
  field: string;
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains';
  value: string | number | boolean;
}

export interface AutomationAction {
  type: 'send_notification' | 'create_alert' | 'notify_manager' | 'log_activity';
  title?: string;
  message?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  category?: 'employee' | 'project' | 'management';
}

@Table({ tableName: 'automation_rules', underscored: true, paranoid: true })
export class AutomationRule extends Model<AutomationRule> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(160), allowNull: false })
  name: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Column({ type: DataType.STRING(80), allowNull: false })
  triggerEvent: string;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  conditions: AutomationCondition[];

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  actions: AutomationAction[];

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isEnabled: boolean;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  executionCount: number;

  @Column({ type: DataType.DATE, allowNull: true })
  lastExecutedAt: Date | null;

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

@Table({ tableName: 'automation_executions', underscored: true, timestamps: false })
export class AutomationExecution extends Model<AutomationExecution> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => AutomationRule)
  @Column({ type: DataType.UUID, allowNull: false })
  ruleId: string;

  @Column({ type: DataType.JSON, allowNull: true })
  triggerPayload: Record<string, unknown> | null;

  @Column({ type: DataType.ENUM('success', 'skipped', 'failed', 'dry_run'), allowNull: false })
  status: 'success' | 'skipped' | 'failed' | 'dry_run';

  @Column({ type: DataType.TEXT, allowNull: true })
  resultSummary: string | null;

  @Default(DataType.NOW)
  @Column({ type: DataType.DATE, allowNull: false })
  executedAt: Date;
}
