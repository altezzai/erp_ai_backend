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
import { Project, PriorityLevel } from '../../projects/models/project.model';
import { TaskType } from '../../task-types/models/task-type.model';
import { TaskStatus } from '../../task-types/models/task-status.model';
import { Employee } from '../../employees/models/employee.model';
import { ProjectMilestone } from '../../project-milestones/models/project-milestone.model';
import { TaskAssignee } from '../../task-assignees/models/task-assignee.model';
import { TaskLabel } from '../../task-labels/models/task-label.model';
import { TaskLabelAssignment } from '../../task-labels/models/task-label-assignment.model';
import { TaskChecklist } from './task-checklist.model';
import { TaskWatcher } from '../../task-watchers/models/task-watcher.model';
import { TaskComment } from '../../task-comments/models/task-comment.model';
import { TaskAttachment } from '../../task-attachments/models/task-attachment.model';

@Table({ tableName: 'tasks', underscored: true, paranoid: true })
export class Task extends Model<Task> {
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

  @Column({ type: DataType.INTEGER, allowNull: false })
  taskNumber: number;

  @Column({ type: DataType.STRING(32), allowNull: false })
  taskKey: string;

  @Column({ type: DataType.STRING(255), allowNull: false })
  title: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @ForeignKey(() => TaskType)
  @Column({ type: DataType.UUID, allowNull: false })
  taskTypeId: string;

  @BelongsTo(() => TaskType)
  taskType: TaskType;

  @ForeignKey(() => TaskStatus)
  @Column({ type: DataType.UUID, allowNull: false })
  statusId: string;

  @BelongsTo(() => TaskStatus)
  status: TaskStatus;

  @Default('medium')
  @Column({ type: DataType.ENUM('lowest', 'low', 'medium', 'high', 'highest'), allowNull: false })
  priority: PriorityLevel;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  reporterEmployeeId: string | null;

  @BelongsTo(() => Employee, 'reporterEmployeeId')
  reporter: Employee | null;

  @ForeignKey(() => Employee)
  @Column({ type: DataType.UUID, allowNull: true })
  primaryAssigneeId: string | null;

  @BelongsTo(() => Employee, 'primaryAssigneeId')
  primaryAssignee: Employee | null;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: true })
  parentTaskId: string | null;

  @BelongsTo(() => Task, 'parentTaskId')
  parentTask: Task | null;

  @HasMany(() => Task, 'parentTaskId')
  subtasks: Task[];

  @ForeignKey(() => ProjectMilestone)
  @Column({ type: DataType.UUID, allowNull: true })
  milestoneId: string | null;

  @BelongsTo(() => ProjectMilestone)
  milestone: ProjectMilestone | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  startDate: string | null;

  @Column({ type: DataType.DATEONLY, allowNull: true })
  dueDate: string | null;

  @Column({ type: DataType.FLOAT, allowNull: true })
  estimatedHours: number | null;

  @Column({ type: DataType.FLOAT, allowNull: true })
  storyPoints: number | null;

  @Column({ type: DataType.TEXT, allowNull: true })
  acceptanceCriteria: string | null;

  @Default(1000)
  @Column({ type: DataType.DOUBLE, allowNull: false })
  boardRank: number;

  @ForeignKey(() => Task)
  @Column({ type: DataType.UUID, allowNull: true })
  epicId: string | null;

  @BelongsTo(() => Task, 'epicId')
  epic: Task | null;

  @Column({ type: DataType.DATE, allowNull: true })
  startedAt: Date | null;

  @Column({ type: DataType.DATE, allowNull: true })
  completedAt: Date | null;

  @HasMany(() => TaskAssignee)
  taskAssignees: TaskAssignee[];

  @BelongsToMany(() => Employee, () => TaskAssignee)
  assignees: Employee[];

  @BelongsToMany(() => TaskLabel, () => TaskLabelAssignment)
  labels: TaskLabel[];

  @HasMany(() => TaskChecklist)
  checklists: TaskChecklist[];

  @HasMany(() => TaskWatcher)
  watchers: TaskWatcher[];

  @HasMany(() => TaskComment)
  comments: TaskComment[];

  @HasMany(() => TaskAttachment)
  attachments: TaskAttachment[];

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
