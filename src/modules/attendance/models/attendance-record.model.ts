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
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Employee } from '../../employees/models/employee.model';

export type AttendanceStatus =
  | 'present'
  | 'absent'
  | 'half_day'
  | 'late'
  | 'on_leave'
  | 'holiday'
  | 'week_off'
  | 'wfh';

@Table({ tableName: 'attendance_records', underscored: true })
export class AttendanceRecord extends Model<AttendanceRecord> {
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

  @Column({ type: DataType.DATEONLY, allowNull: false })
  attendanceDate: string;

  @Column({ type: DataType.DATE, allowNull: true })
  checkInAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  checkOutAt: Date | null;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  breakMinutes: number;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  workedMinutes: number;

  @Default('present')
  @Column({
    type: DataType.ENUM('present', 'absent', 'half_day', 'late', 'on_leave', 'holiday', 'week_off', 'wfh'),
    allowNull: false,
  })
  status: AttendanceStatus;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isLate: boolean;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isEarlyDeparture: boolean;

  @Default('office')
  @Column({ type: DataType.ENUM('office', 'wfh', 'remote'), allowNull: false })
  workMode: 'office' | 'wfh' | 'remote';

  @Column({ type: DataType.TEXT, allowNull: true })
  notes: string | null;

  @Column({ type: DataType.DOUBLE, allowNull: true })
  checkInLatitude: number | null;

  @Column({ type: DataType.DOUBLE, allowNull: true })
  checkInLongitude: number | null;

  @Column({ type: DataType.FLOAT, allowNull: true })
  checkInDistanceMeters: number | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
