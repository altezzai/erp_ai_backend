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
import { Customer } from '../../crm/models/crm.model';
import { Project } from '../../projects/models/project.model';
import { Employee } from '../../employees/models/employee.model';

@Table({ tableName: 'document_folders', underscored: true })
export class DocumentFolder extends Model<DocumentFolder> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.UUID, allowNull: true })
  parentFolderId: string | null;

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Default('general')
  @Column({ type: DataType.STRING(60), allowNull: false })
  category: string;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'enterprise_documents', underscored: true, paranoid: true })
export class EnterpriseDocument extends Model<EnterpriseDocument> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => DocumentFolder)
  @Column({ type: DataType.UUID, allowNull: true })
  folderId: string | null;

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @Default('project_documents')
  @Column({ type: DataType.STRING(80), allowNull: false })
  category: string;

  @Column({ type: DataType.JSON, allowNull: true })
  tags: string[] | null;

  @Column({ type: DataType.STRING(500), allowNull: true })
  fileUrl: string | null;

  @Column({ type: DataType.STRING(120), allowNull: true })
  mimeType: string | null;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  fileSize: number;

  @Column({ type: DataType.TEXT('long'), allowNull: true })
  contentText: string | null;

  @Default(1)
  @Column({ type: DataType.INTEGER, allowNull: false })
  currentVersion: number;

  @Default('organization')
  @Column({
    type: DataType.ENUM('organization', 'private', 'client_shared', 'restricted_hr'),
    allowNull: false,
  })
  visibility: 'organization' | 'private' | 'client_shared' | 'restricted_hr';

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @ForeignKey(() => Customer)
  @Column({ type: DataType.UUID, allowNull: true })
  customerId: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  expiryDate: string | null;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  downloadCount: number;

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

@Table({ tableName: 'document_versions', underscored: true })
export class DocumentVersion extends Model<DocumentVersion> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => EnterpriseDocument)
  @Column({ type: DataType.UUID, allowNull: false })
  documentId: string;

  @Column({ type: DataType.INTEGER, allowNull: false })
  versionNumber: number;

  @Column({ type: DataType.STRING(500), allowNull: true })
  fileUrl: string | null;

  @Column({ type: DataType.STRING(255), allowNull: true })
  changeNote: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'contracts', underscored: true, paranoid: true })
export class Contract extends Model<Contract> {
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

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @ForeignKey(() => EnterpriseDocument)
  @Column({ type: DataType.UUID, allowNull: true })
  documentId: string | null;

  @Column({ type: DataType.STRING(60), allowNull: false })
  contractNumber: string;

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  startDate: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  endDate: string;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  renewalDate: string | null;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  contractValue: number;

  @Default('USD')
  @Column({ type: DataType.STRING(10), allowNull: false })
  currency: string;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  ownerEmployeeId: string | null;

  @BelongsTo(() => Employee, 'ownerEmployeeId')
  owner: Employee | null;

  @Default('draft')
  @Column({
    type: DataType.ENUM('draft', 'under_review', 'approved', 'active', 'expired', 'terminated'),
    allowNull: false,
  })
  status: 'draft' | 'under_review' | 'approved' | 'active' | 'expired' | 'terminated';

  @Column({ type: DataType.TEXT, allowNull: true })
  termsSummary: string | null;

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
