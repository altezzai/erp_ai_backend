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
import { Employee } from './employee.model';

@Table({
  tableName: 'employee_documents',
  underscored: true,
  paranoid: true,
})
export class EmployeeDocument extends Model<EmployeeDocument> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false })
  employeeId: string;

  @BelongsTo(() => Employee)
  employee: Employee;

  @Column({ type: DataType.STRING(150), allowNull: false })
  title: string;

  @Default('general')
  @Column({ type: DataType.STRING(60), allowNull: false })
  category: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  fileName: string;

  @Column({ type: DataType.STRING(500), allowNull: false })
  fileUrl: string;

  @Column({ type: DataType.STRING(120), allowNull: true })
  mimeType: string | null;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  fileSize: number;

  @Column({ type: DataType.UUID, allowNull: true })
  uploadedBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;

  @DeletedAt
  deletedAt: Date | null;
}
