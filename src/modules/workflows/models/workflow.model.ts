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
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { WorkflowTransition } from './workflow-transition.model';

@Table({ tableName: 'workflows', underscored: true, paranoid: true })
export class Workflow extends Model<Workflow> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Default(1)
  @Column({ type: DataType.INTEGER, allowNull: false })
  version: number;

  @Default('active')
  @Column({ type: DataType.ENUM('active', 'inactive'), allowNull: false })
  status: 'active' | 'inactive';

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isDefault: boolean;

  @HasMany(() => WorkflowTransition)
  transitions: WorkflowTransition[];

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
