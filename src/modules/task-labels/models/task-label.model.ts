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

@Table({ tableName: 'task_labels', underscored: true })
export class TaskLabel extends Model<TaskLabel> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(60), allowNull: false })
  name: string;

  @Default('#635BDB')
  @Column({ type: DataType.STRING(20), allowNull: false })
  color: string;

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
