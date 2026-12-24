import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  HasMany,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { User } from '../../users/models/user.model';

@Table({ tableName: 'ai_provider_configs', underscored: true })
export class AiProviderConfig extends Model<AiProviderConfig> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Default('deterministic_local')
  @Column({
    type: DataType.ENUM('deterministic_local', 'openai', 'gemini', 'anthropic'),
    allowNull: false,
  })
  provider: 'deterministic_local' | 'openai' | 'gemini' | 'anthropic';

  @Default('erp-deterministic-v1')
  @Column({ type: DataType.STRING(100), allowNull: false })
  modelName: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  encryptedApiKey: string | null;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  allowExternalDocuments: boolean;

  @Default(500000)
  @Column({ type: DataType.INTEGER, allowNull: false })
  monthlyTokenLimit: number;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isActive: boolean;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'ai_conversations', underscored: true })
export class AiConversation extends Model<AiConversation> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @HasMany(() => AiMessage)
  messages: AiMessage[];

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'ai_messages', underscored: true })
export class AiMessage extends Model<AiMessage> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => AiConversation)
  @Column({ type: DataType.UUID, allowNull: false })
  conversationId: string;

  @Column({ type: DataType.ENUM('user', 'assistant', 'system'), allowNull: false })
  role: 'user' | 'assistant' | 'system';

  @Column({ type: DataType.TEXT('long'), allowNull: false })
  content: string;

  @Column({ type: DataType.JSON, allowNull: true })
  sources: Array<{ type: string; id?: string; label: string }> | null;

  @Column({ type: DataType.JSON, allowNull: true })
  suggestedActions: Array<{ action: string; label: string; requiresConfirmation: boolean; payload?: Record<string, unknown> }> | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'ai_usage_logs', underscored: true })
export class AiUsageLog extends Model<AiUsageLog> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  provider: string;

  @Column({ type: DataType.STRING(80), allowNull: false })
  feature: string;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  promptTokens: number;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  completionTokens: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(10, 6), allowNull: false })
  estimatedCostUsd: number;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
