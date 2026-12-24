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

@Table({ tableName: 'audit_events', underscored: true, updatedAt: false })
export class AuditEvent extends Model<AuditEvent> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.UUID, allowNull: true })
  userId: string | null;

  @Column({ type: DataType.STRING(100), allowNull: false })
  eventType: string;

  @Column({ type: DataType.STRING(80), allowNull: false })
  entityType: string;

  @Column({ type: DataType.UUID, allowNull: true })
  entityId: string | null;

  @Column({ type: DataType.STRING(64), allowNull: true })
  ipAddress: string | null;

  @Column({ type: DataType.STRING(80), allowNull: true })
  correlationId: string | null;

  @Column({ type: DataType.TEXT, allowNull: false })
  summary: string;

  @Column({ type: DataType.JSON, allowNull: true })
  metadata: Record<string, unknown> | null;

  @CreatedAt
  createdAt: Date;
}

@Table({ tableName: 'data_retention_policies', underscored: true })
export class DataRetentionPolicy extends Model<DataRetentionPolicy> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(80), allowNull: false })
  entityType: string;

  @Default(365)
  @Column({ type: DataType.INTEGER, allowNull: false })
  retentionDays: number;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  autoArchive: boolean;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'support_access_sessions', underscored: true })
export class SupportAccessSession extends Model<SupportAccessSession> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.UUID, allowNull: false })
  platformAdminUserId: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  reason: string;

  @Column({ type: DataType.UUID, allowNull: true })
  approvedByOrgUserId: string | null;

  @Column({ type: DataType.DATE, allowNull: false })
  expiresAt: Date;

  @Column({ type: DataType.DATE, allowNull: true })
  revokedAt: Date | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
