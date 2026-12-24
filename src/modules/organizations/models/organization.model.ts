import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';

export interface WorkingHours {
  start: string;
  end: string;
}

export interface HolidayItem {
  date: string;
  name: string;
}

@Table({
  tableName: 'organizations',
  underscored: true,
  paranoid: true,
})
export class Organization extends Model<Organization> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({ type: DataType.STRING(50), allowNull: false, unique: true })
  code: string;

  @Column({ type: DataType.STRING(500), allowNull: true })
  logoUrl: string | null;

  @Column({ type: DataType.STRING(150), allowNull: true })
  email: string | null;

  @Column({ type: DataType.STRING(40), allowNull: true })
  phone: string | null;

  @Column({ type: DataType.STRING(255), allowNull: true })
  website: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  address: string | null;

  @Column({ type: DataType.STRING(100), allowNull: true })
  city: string | null;

  @Column({ type: DataType.STRING(100), allowNull: true })
  state: string | null;

  @Column({ type: DataType.STRING(100), allowNull: true })
  country: string | null;

  @Column({ type: DataType.STRING(30), allowNull: true })
  postalCode: string | null;

  @Default('UTC')
  @Column({ type: DataType.STRING(80), allowNull: false })
  timezone: string;

  @Default('USD')
  @Column({ type: DataType.STRING(10), allowNull: false })
  currency: string;

  @Default(1)
  @Column({ type: DataType.INTEGER, allowNull: false })
  financialYearStartMonth: number;

  @Default('Jan - Dec')
  @Column({ type: DataType.STRING(30), allowNull: false })
  financialYearLabel: string;

  @Default(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'])
  @Column({ type: DataType.JSON, allowNull: false })
  workingDays: string[];

  @Default({ start: '09:00', end: '18:00' })
  @Column({ type: DataType.JSON, allowNull: false })
  workingHours: WorkingHours;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  holidayCalendar: HolidayItem[];

  @Default({ allowMultiTeamMembership: true })
  @Column({ type: DataType.JSON, allowNull: false })
  settings: Record<string, unknown>;

  @Default('active')
  @Column({ type: DataType.ENUM('active', 'inactive'), allowNull: false })
  status: 'active' | 'inactive';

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
