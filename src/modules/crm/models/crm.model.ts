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
import { Employee } from '../../employees/models/employee.model';

@Table({ tableName: 'customers', underscored: true, paranoid: true })
export class Customer extends Model<Customer> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.UUID, allowNull: true })
  branchId: string | null;

  @Column({ type: DataType.STRING(180), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(40), allowNull: false })
  code: string;

  @Column({ type: DataType.STRING(100), allowNull: true })
  industry: string | null;

  @Column({ type: DataType.STRING(150), allowNull: true })
  email: string | null;

  @Column({ type: DataType.STRING(40), allowNull: true })
  phone: string | null;

  @Column({ type: DataType.STRING(255), allowNull: true })
  website: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  billingAddress: string | null;

  @Column({ type: DataType.STRING(32), allowNull: true })
  gstin: string | null;

  @Column({ type: DataType.STRING(80), allowNull: true })
  taxId: string | null;

  @Column({ type: DataType.JSON, allowNull: true })
  contacts: Array<{ name: string; email?: string; phone?: string; role?: string }> | null;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  accountManagerId: string | null;

  @BelongsTo(() => Employee, 'accountManagerId')
  accountManager: Employee | null;

  @Default('active')
  @Column({ type: DataType.ENUM('active', 'inactive', 'prospect'), allowNull: false })
  status: 'active' | 'inactive' | 'prospect';

  @Column({ type: DataType.TEXT, allowNull: true })
  notes: string | null;

  @Column({ type: DataType.JSON, allowNull: true })
  customFields: Record<string, unknown> | null;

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

@Table({ tableName: 'crm_leads', underscored: true, paranoid: true })
export class CrmLead extends Model<CrmLead> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.UUID, allowNull: true })
  branchId: string | null;

  @Column({ type: DataType.STRING(150), allowNull: false })
  leadName: string;

  @Column({ type: DataType.STRING(180), allowNull: false })
  companyName: string;

  @Column({ type: DataType.STRING(150), allowNull: true })
  email: string | null;

  @Column({ type: DataType.STRING(40), allowNull: true })
  phone: string | null;

  @Column({ type: DataType.STRING(80), allowNull: true })
  source: string | null;

  @Column({ type: DataType.STRING(255), allowNull: true })
  interestedServices: string | null;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  estimatedValue: number;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  ownerEmployeeId: string | null;

  @BelongsTo(() => Employee, 'ownerEmployeeId')
  owner: Employee | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  followUpDate: string | null;

  @Default('new')
  @Column({
    type: DataType.ENUM('new', 'contacted', 'qualified', 'proposal_sent', 'negotiation', 'won', 'lost'),
    allowNull: false,
  })
  status: 'new' | 'contacted' | 'qualified' | 'proposal_sent' | 'negotiation' | 'won' | 'lost';

  @Column({ type: DataType.UUID, allowNull: true })
  convertedCustomerId: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  notes: string | null;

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

@Table({ tableName: 'crm_opportunities', underscored: true, paranoid: true })
export class CrmOpportunity extends Model<CrmOpportunity> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => CrmLead)
  @Column({ type: DataType.UUID, allowNull: true })
  leadId: string | null;

  @ForeignKey(() => Customer)
  @Column({ type: DataType.UUID, allowNull: true })
  customerId: string | null;

  @BelongsTo(() => Customer)
  customer: Customer | null;

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  expectedValue: number;

  @Default(25)
  @Column({ type: DataType.INTEGER, allowNull: false })
  probability: number;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  expectedCloseDate: string | null;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  salesEmployeeId: string | null;

  @BelongsTo(() => Employee, 'salesEmployeeId')
  salesEmployee: Employee | null;

  @Default('discovery')
  @Column({
    type: DataType.ENUM('discovery', 'proposal', 'negotiation', 'won', 'lost'),
    allowNull: false,
  })
  stage: 'discovery' | 'proposal' | 'negotiation' | 'won' | 'lost';

  @Column({ type: DataType.UUID, allowNull: true })
  convertedProjectId: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  notes: string | null;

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
