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

@Table({ tableName: 'custom_field_definitions', underscored: true })
export class CustomFieldDefinition extends Model<CustomFieldDefinition> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({
    type: DataType.ENUM('project', 'task', 'employee', 'customer', 'lead', 'contract'),
    allowNull: false,
  })
  entityType: 'project' | 'task' | 'employee' | 'customer' | 'lead' | 'contract';

  @Column({ type: DataType.STRING(80), allowNull: false })
  fieldKey: string;

  @Column({ type: DataType.STRING(120), allowNull: false })
  label: string;

  @Column({
    type: DataType.ENUM('text', 'number', 'date', 'dropdown', 'multi_select', 'checkbox', 'url'),
    allowNull: false,
  })
  fieldType: 'text' | 'number' | 'date' | 'dropdown' | 'multi_select' | 'checkbox' | 'url';

  @Column({ type: DataType.JSON, allowNull: true })
  options: string[] | null;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isRequired: boolean;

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

@Table({ tableName: 'enterprise_templates', underscored: true })
export class EnterpriseTemplate extends Model<EnterpriseTemplate> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({
    type: DataType.ENUM('project', 'task', 'sprint', 'report', 'automation', 'approval'),
    allowNull: false,
  })
  templateType: 'project' | 'task' | 'sprint' | 'report' | 'automation' | 'approval';

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Column({ type: DataType.JSON, allowNull: false })
  payload: Record<string, unknown>;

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
