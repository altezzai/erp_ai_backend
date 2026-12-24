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
import { Board } from './board.model';
import { User } from '../../users/models/user.model';

@Table({ tableName: 'board_members', underscored: true })
export class BoardMember extends Model<BoardMember> {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  id: string;

  @ForeignKey(() => Organization)
  @Column({ type: DataType.UUID, allowNull: false })
  organizationId: string;

  @ForeignKey(() => Board)
  @Column({ type: DataType.UUID, allowNull: false })
  boardId: string;

  @ForeignKey(() => User)
  @Column({ type: DataType.UUID, allowNull: false })
  userId: string;

  @BelongsTo(() => User)
  user: User;

  @Default('editor')
  @Column({ type: DataType.ENUM('admin', 'editor', 'viewer'), allowNull: false })
  role: 'admin' | 'editor' | 'viewer';

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
