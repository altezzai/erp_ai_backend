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
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Project } from '../../projects/models/project.model';
import { Task } from '../../tasks/models/task.model';

@Table({ tableName: 'organization_integrations', underscored: true })
export class OrganizationIntegration extends Model<OrganizationIntegration> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  provider: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  category: string;

  @Column({ type: DataType.STRING(120), allowNull: false })
  displayName: string;

  @Default('connected')
  @Column({ type: DataType.ENUM('connected', 'disconnected', 'error'), allowNull: false })
  status: 'connected' | 'disconnected' | 'error';

  @Column({ type: DataType.JSON, allowNull: true })
  config: Record<string, unknown> | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  encryptedCredentials: string | null;

  @Column({ type: DataType.STRING(128), allowNull: true })
  webhookSecretHash: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  lastSyncedAt: Date | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  lastError: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'integration_sync_logs', underscored: true })
export class IntegrationSyncLog extends Model<IntegrationSyncLog> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => OrganizationIntegration)
  @Column({ type: DataType.UUID, allowNull: false })
  integrationId: string;

  @Column({ type: DataType.ENUM('success', 'failed'), allowNull: false })
  status: 'success' | 'failed';

  @Column({ type: DataType.TEXT, allowNull: true })
  summary: string | null;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  itemsProcessed: number;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'integration_webhook_events', underscored: true })
export class IntegrationWebhookEvent extends Model<IntegrationWebhookEvent> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  provider: string;

  @Column({ type: DataType.STRING(150), allowNull: false })
  externalEventId: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  eventType: string;

  @Column({ type: DataType.JSON, allowNull: true })
  payload: Record<string, unknown> | null;

  @Column({ type: DataType.DATE, allowNull: true })
  processedAt: Date | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'dev_task_links', underscored: true })
export class DevTaskLink extends Model<DevTaskLink> {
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

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: false })
  taskId: string;

  @Column({ type: DataType.ENUM('github', 'gitlab', 'bitbucket'), allowNull: false })
  provider: 'github' | 'gitlab' | 'bitbucket';

  @Column({ type: DataType.ENUM('branch', 'commit', 'pull_request', 'deployment'), allowNull: false })
  linkType: 'branch' | 'commit' | 'pull_request' | 'deployment';

  @Column({ type: DataType.STRING(200), allowNull: false })
  repository: string;

  @Column({ type: DataType.STRING(200), allowNull: false })
  externalRef: string;

  @Column({ type: DataType.STRING(255), allowNull: true })
  title: string | null;

  @Column({ type: DataType.STRING(500), allowNull: true })
  url: string | null;

  @Default('open')
  @Column({ type: DataType.STRING(40), allowNull: false })
  status: string;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
