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

@Table({ tableName: 'leave_types', underscored: true })
export class LeaveType extends Model<LeaveType> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(30), allowNull: false })
  code: string;

  @Default(12)
  @Column({ type: DataType.FLOAT, allowNull: false })
  defaultDaysPerYear: number;

  @Default(true)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isPaid: boolean;

  @Default('#635BDB')
  @Column({ type: DataType.STRING(20), allowNull: false })
  color: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
