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
import { Customer } from '../../crm/models/crm.model';
import { User } from '../../users/models/user.model';
import { Project } from '../../projects/models/project.model';

export interface ClientPermissionsPolicy {
  viewProgress: boolean;
  viewSelectedTasks: boolean;
  commentOnSharedTasks: boolean;
  uploadDocuments: boolean;
  approveDeliverables: boolean;
  viewInvoices: boolean;
  createSupportRequests: boolean;
}

@Table({ tableName: 'client_project_access', underscored: true })
export class ClientProjectAccess extends Model<ClientProjectAccess> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Customer)
  @Column({ type: DataType.UUID, allowNull: false })
  customerId: string;

  @BelongsTo(() => Customer)
  customer: Customer;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @BelongsTo(() => User)
  user: User;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: false })
  projectId: string;

  @BelongsTo(() => Project)
  project: Project;

  @Column({ type: DataType.JSON, allowNull: false })
  permissions: ClientPermissionsPolicy;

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

@Table({ tableName: 'client_deliverable_approvals', underscored: true })
export class ClientDeliverableApproval extends Model<ClientDeliverableApproval> {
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

  @ForeignKey(() => Customer)
  @Column({ type: DataType.UUID, allowNull: false })
  customerId: string;

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Default('pending')
  @Column({ type: DataType.ENUM('pending', 'approved', 'changes_requested'), allowNull: false })
  status: 'pending' | 'approved' | 'changes_requested';

  @Column({ type: DataType.UUID, allowNull: true })
  reviewedByUserId: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  reviewedAt: Date | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  feedbackNote: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'client_support_requests', underscored: true })
export class ClientSupportRequest extends Model<ClientSupportRequest> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Customer)
  @Column({ type: DataType.UUID, allowNull: false })
  customerId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @Column({ type: DataType.UUID, allowNull: false })
  submittedByUserId: string;

  @Column({ type: DataType.STRING(200), allowNull: false })
  subject: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  description: string;

  @Default('medium')
  @Column({ type: DataType.ENUM('low', 'medium', 'high', 'urgent'), allowNull: false })
  priority: 'low' | 'medium' | 'high' | 'urgent';

  @Default('open')
  @Column({ type: DataType.ENUM('open', 'in_progress', 'resolved', 'closed'), allowNull: false })
  status: 'open' | 'in_progress' | 'resolved' | 'closed';

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
