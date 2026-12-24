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

@Table({ tableName: 'report_templates', underscored: true })
export class ReportTemplate extends Model<ReportTemplate> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({
    type: DataType.ENUM('employee', 'project', 'finance', 'customer', 'organization'),
    allowNull: false,
  })
  category: 'employee' | 'project' | 'finance' | 'customer' | 'organization';

  @Column({ type: DataType.JSON, allowNull: false })
  config: Record<string, unknown>;

  @Default('none')
  @Column({
    type: DataType.ENUM('none', 'daily', 'weekly', 'monthly', 'quarterly'),
    allowNull: false,
  })
  scheduleFrequency: 'none' | 'daily' | 'weekly' | 'monthly' | 'quarterly';

  @Column({ type: DataType.JSON, allowNull: true })
  recipients: string[] | null;

  @Column({ type: DataType.DATE, allowNull: true })
  lastRunAt: Date | null;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  updatedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
