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

@Table({ tableName: 'skills', underscored: true })
export class Skill extends Model<Skill> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string;

  @Default('Technical')
  @Column({ type: DataType.STRING(80), allowNull: false })
  category: string;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}

@Table({ tableName: 'employee_skills', underscored: true })
export class EmployeeSkill extends Model<EmployeeSkill> {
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

  @ForeignKey(() => Skill)
  @Column({ type: DataType.UUID, allowNull: false })
  skillId: string;

  @BelongsTo(() => Skill)
  skill: Skill;

  @Default('intermediate')
  @Column({ type: DataType.ENUM('beginner', 'intermediate', 'advanced', 'expert'), allowNull: false })
  level: 'beginner' | 'intermediate' | 'advanced' | 'expert';

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  isVerified: boolean;

  @Column({ type: DataType.UUID, allowNull: true })
  verifiedBy: string | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  notes: string | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
