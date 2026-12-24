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
import { Team } from '../../teams/models/team.model';
import { User } from '../../users/models/user.model';
import { BoardColumn } from './board-column.model';
import { BoardMember } from './board-member.model';

export type BoardType = 'kanban' | 'scrum';
export type BoardVisibility = 'project' | 'team' | 'private';

@Table({ tableName: 'boards', underscored: true, paranoid: true })
export class Board extends Model<Board> {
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

  @ForeignKey(() => Team)
  @Column({ type: DataType.UUID, allowNull: true })
  teamId: string | null;

  @Column({ type: DataType.STRING(150), allowNull: false })
  name: string;

  @Column({ type: DataType.TEXT, allowNull: true })
  description: string | null;

  @Default('kanban')
  @Column({ type: DataType.ENUM('kanban', 'scrum'), allowNull: false })
  boardType: BoardType;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: true })
  ownerUserId: string | null;

  @BelongsTo(() => User, 'ownerUserId')
  owner: User | null;

  @Default('project')
  @Column({ type: DataType.ENUM('project', 'team', 'private'), allowNull: false })
  visibility: BoardVisibility;

  @Default(false)
  @Column({ type: DataType.BOOLEAN, allowNull: false })
  allowMultipleActiveSprints: boolean;

  @Default({})
  @Column({ type: DataType.JSON, allowNull: false })
  filterConfig: Record<string, unknown>;

  @Default({ showStoryPoints: true, showDueDate: true, showLabels: true, showEpic: true })
  @Column({ type: DataType.JSON, allowNull: false })
  cardConfig: Record<string, unknown>;

  @Default('active')
  @Column({ type: DataType.ENUM('active', 'archived'), allowNull: false })
  status: 'active' | 'archived';

  @Column({ type: DataType.DATE, allowNull: true })
  archivedAt: Date | null;

  @HasMany(() => BoardColumn)
  columns: BoardColumn[];

  @HasMany(() => BoardMember)
  members: BoardMember[];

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
