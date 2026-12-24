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
  CreatedAt,
  UpdatedAt,
  DeletedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Project } from '../../projects/models/project.model';
import { Board } from '../../boards/models/board.model';
import { SprintTask } from './sprint-task.model';

export type SprintStatus = 'future' | 'active' | 'completed' | 'cancelled';

@Table({ tableName: 'sprints', underscored: true, paranoid: true })
export class Sprint extends Model<Sprint> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Project)
  @Column({ type: DataType.UUID, allowNull: false })
  projectId: string;

  @BelongsTo(() => Project)
  project: Project;

  @ForeignKey(() => Board)
  @Column({ type: DataType.UUID, allowNull: false })
  boardId: string;

  @BelongsTo(() => Board)
  board: Board;

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  goal: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  startDate: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  endDate: string | null;

  @Default('future')
  @Column({ type: DataType.ENUM('future', 'active', 'completed', 'cancelled'), allowNull: false })
  status: SprintStatus;

  @Default(0)
  @Column({ type: DataType.FLOAT, allowNull: false })
  committedPoints: number;

  @Default(0)
  @Column({ type: DataType.FLOAT, allowNull: false })
  completedPoints: number;

  @Column({ type: DataType.DATE, allowNull: true })
  startedAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  completedAt: Date | null;

  @Column({ type: DataType.UUID, allowNull: true })
  startedBy: string | null;

  @Column({ type: DataType.UUID, allowNull: true })
  completedBy: string | null;

  @HasMany(() => SprintTask)
  sprintTasks: SprintTask[];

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
