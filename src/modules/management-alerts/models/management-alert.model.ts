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

@Table({ tableName: 'management_alerts', underscored: true })
export class ManagementAlert extends Model<ManagementAlert> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(200), allowNull: false })
  title: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  description: string;

  @Default('management')
  @Column({ type: DataType.ENUM('employee', 'project', 'management'), allowNull: false })
  category: 'employee' | 'project' | 'management';

  @Default('medium')
  @Column({ type: DataType.ENUM('low', 'medium', 'high', 'critical'), allowNull: false })
  severity: 'low' | 'medium' | 'high' | 'critical';

  @Column({ type: DataType.UUID, allowNull: true })
  employeeId: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  projectId: string | null;

  @Column({ type: DataType.STRING(150), allowNull: false })
  triggerRule: string;

  @Column({ type: DataType.JSON, allowNull: true })
  evidence: Record<string, unknown> | null;

  @Default('new')
  @Column({
    type: DataType.ENUM('new', 'acknowledged', 'in_progress', 'resolved', 'dismissed'),
    allowNull: false,
  })
  status: 'new' | 'acknowledged' | 'in_progress' | 'resolved' | 'dismissed';

  @Column({ type: DataType.TEXT, allowNull: true })
  resolutionNotes: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  resolvedBy: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  resolvedAt: Date | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
