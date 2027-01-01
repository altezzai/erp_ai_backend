import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  HasMany,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Customer } from '../../crm/models/crm.model';
import { Project } from '../../projects/models/project.model';

@Table({ tableName: 'invoices', underscored: true, paranoid: true })
export class Invoice extends Model<Invoice> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @BelongsTo(() => Organization)
  organization: Organization;

  @ForeignKey(() => Customer)
  @Column({ type: DataType.UUID, allowNull: false })
  customerId: string;

  @BelongsTo(() => Customer)
  customer: Customer;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @BelongsTo(() => Project)
  project: Project | null;

  @Column({ type: DataType.STRING(200), allowNull: true })
  projectName: string | null;

  @Column({ type: DataType.STRING(60), allowNull: false })
  invoiceNumber: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  issueDate: string;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  dueDate: string;

  @Default('INR')
  @Column({ type: DataType.STRING(10), allowNull: false })
  currency: string;

  @Default('IGST')
  @Column({
    type: DataType.ENUM('IGST', 'CGST_SGST', 'NONE'),
    allowNull: false,
  })
  taxType: 'IGST' | 'CGST_SGST' | 'NONE';

  @Default(18)
  @Column({ type: DataType.DECIMAL(6, 2), allowNull: false })
  taxRate: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  subtotal: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  taxAmount: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  discountAmount: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  totalAmount: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  paidAmount: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  balanceDue: number;

  @Default('draft')
  @Column({
    type: DataType.ENUM('draft', 'sent', 'partially_paid', 'paid', 'overdue', 'cancelled'),
    allowNull: false,
  })
  status: 'draft' | 'sent' | 'partially_paid' | 'paid' | 'overdue' | 'cancelled';

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isFinalized: boolean;

  @Column({ type: DataType.STRING(120), allowNull: true })
  paymentTerms: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  notes: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  termsAndConditions: string | null;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  includeSignature: boolean;

  @HasMany(() => InvoiceItem)
  items: InvoiceItem[];

  @HasMany(() => InvoicePayment)
  payments: InvoicePayment[];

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

@Table({ tableName: 'invoice_items', underscored: true })
export class InvoiceItem extends Model<InvoiceItem> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Invoice)
  @Column({ type: DataType.UUID, allowNull: false })
  invoiceId: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  description: string;

  @Column({ type: DataType.STRING(32), allowNull: true })
  hsnCode: string | null;

  @Default(1)
  @Column({ type: DataType.DECIMAL(12, 2), allowNull: false })
  quantity: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  unitPrice: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(6, 2), allowNull: false })
  taxRate: number;

  @Default(0)
  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  lineTotal: number;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'invoice_payments', underscored: true })
export class InvoicePayment extends Model<InvoicePayment> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Invoice)
  @Column({ type: DataType.UUID, allowNull: false })
  invoiceId: string;

  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  amount: number;

  @Column({ type: DataType.DATEONLY, allowNull: false })
  paymentDate: string;

  @Default('bank_transfer')
  @Column({ type: DataType.STRING(60), allowNull: false })
  paymentMethod: string;

  @Column({ type: DataType.STRING(120), allowNull: true })
  transactionRef: string | null;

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
}

@Table({ tableName: 'credit_notes', underscored: true })
export class CreditNote extends Model<CreditNote> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Invoice)
  @Column({ type: DataType.UUID, allowNull: false })
  invoiceId: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  creditNoteNumber: string;

  @Column({ type: DataType.DECIMAL(14, 2), allowNull: false })
  amount: number;

  @Column({ type: DataType.TEXT, allowNull: false })
  reason: string;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
