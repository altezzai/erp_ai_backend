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

@Table({ tableName: 'task_types', underscored: true })
export class TaskType extends Model<TaskType> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(80), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(80), allowNull: false })
  slug: string;

  @Default('check-square')
  @Column({ type: DataType.STRING(40), allowNull: false })
  icon: string;

  @Default('#3985E8')
  @Column({ type: DataType.STRING(20), allowNull: false })
  color: string;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isSubtaskType: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isSystem: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
