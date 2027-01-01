import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  BelongsTo,
  HasMany,
  BelongsToMany,
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { User } from '../../users/models/user.model';
import { Department } from '../../departments/models/department.model';
import { Designation } from '../../designations/models/designation.model';
import { Team } from '../../teams/models/team.model';
import { TeamMember } from '../../teams/models/team-member.model';
import { EmployeeDocument } from './employee-document.model';

export interface EmergencyContact {
  name: string;
  relationship: string;
  phone: string;
}

export interface EmployeeAddress {
  street?: string;
  city?: string;
  state?: string;
  country?: string;
  postalCode?: string;
}

@Table({
  tableName: 'employees',
  underscored: true,
  paranoid: true,
})
export class Employee extends Model<Employee> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @BelongsTo(() => Organization)
  organization: Organization;

  @Column({ type: DataType.STRING(50), allowNull: false })
  employeeCode: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true })
  userId: string | null;

  @BelongsTo(() => User)
  user: User | null;

  @Column({ type: DataType.STRING(100), allowNull: false })
  firstName: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  lastName: string;

  @Column({ type: DataType.STRING(500), allowNull: true })
  profilePhotoUrl: string | null;

  @Column({ type: DataType.STRING(150), allowNull: false })
  email: string;

  @Column({ type: DataType.STRING(40), allowNull: true })
  phone: string | null;

  @Column({ type: DataType.STRING(30), allowNull: true })
  gender: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  dateOfBirth: string | null;

  @ForeignKey(() => Designation)
  @Column({ type: DataType.UUID, allowNull: true })
  designationId: string | null;

  @BelongsTo(() => Designation)
  designation: Designation | null;

  @ForeignKey(() => Department)
  @Column({ type: DataType.UUID, allowNull: true })
  departmentId: string | null;

  @BelongsTo(() => Department, 'departmentId')
  department: Department | null;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  reportingManagerId: string | null;

  @BelongsTo(() => Employee, 'reportingManagerId')
  reportingManager: Employee | null;

  @Column({ type: DataType.UUID, allowNull: true })
  primaryBranchId: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  joiningDate: string | null;

  @Default('full_time')
  @Column({
    type: DataType.ENUM('full_time', 'part_time', 'contract', 'intern', 'consultant'),
    allowNull: false,
  })
  employmentType: 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant';

  @Default('office_only')
  @Column({
    type: DataType.ENUM('office_only', 'hybrid', 'remote'),
    allowNull: false,
  })
  workPolicy: 'office_only' | 'hybrid' | 'remote';

  @Default('active')
  @Column({
    type: DataType.ENUM('active', 'inactive', 'on_leave', 'probation', 'terminated'),
    allowNull: false,
  })
  employmentStatus: 'active' | 'inactive' | 'on_leave' | 'probation' | 'terminated';

  @Column({ type: DataType.STRING(150), allowNull: true })
  workLocation: string | null;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  skills: string[];

  @Default(0)
  @Column({ type: DataType.FLOAT, allowNull: false })
  experienceYears: number;

  @Column({ type: DataType.JSON, allowNull: true })
  emergencyContact: EmergencyContact | null;

  @Column({ type: DataType.JSON, allowNull: true })
  address: EmployeeAddress | null;

  @HasMany(() => EmployeeDocument)
  documents: EmployeeDocument[];

  @BelongsToMany(() => Team, () => TeamMember)
  teams: Team[];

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
