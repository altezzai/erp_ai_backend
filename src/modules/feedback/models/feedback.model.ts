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
import { User } from '../../users/models/user.model';

@Table({ tableName: 'one_to_one_meetings', underscored: true })
export class OneToOneMeeting extends Model<OneToOneMeeting> {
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

  @BelongsTo(() => Employee, 'employeeId')
  employee: Employee;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: false })
  managerEmployeeId: string;

  @BelongsTo(() => Employee, 'managerEmployeeId')
  manager: Employee;

  @Column({ type: DataType.DATE, allowNull: false })
  scheduledAt: Date;

  @Column({ type: DataType.TEXT, allowNull: true })
  agenda: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  discussionNotes: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  privateManagerNotes: string | null;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  actionItems: Array<{ title: string; done: boolean }>;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  followUpDate: string | null;

  @Default('scheduled')
  @Column({
    type: DataType.ENUM('scheduled', 'completed', 'follow_up_required', 'cancelled'),
    allowNull: false,
  })
  status: 'scheduled' | 'completed' | 'follow_up_required' | 'cancelled';

  @Column({ type: DataType.UUID, allowNull: true })
  createdBy: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'employee_feedback', underscored: true })
export class EmployeeFeedback extends Model<EmployeeFeedback> {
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

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  authorUserId: string;

  @BelongsTo(() => User, 'authorUserId')
  author: User;

  @Default('Work Quality')
  @Column({ type: DataType.STRING(60), allowNull: false })
  category: string;

  @Column({ type: DataType.TEXT, allowNull: false })
  content: string;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isPrivate: boolean;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
