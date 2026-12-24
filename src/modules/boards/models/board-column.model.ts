import {
  Table,
  Column,
  Model,
  DataType,
  PrimaryKey,
  Default,
  ForeignKey,
  CreatedAt,
  UpdatedAt,
} from 'sequelize-typescript';
import { Organization } from '../../organizations/models/organization.model';
import { Board } from './board.model';

@Table({ tableName: 'board_columns', underscored: true })
export class BoardColumn extends Model<BoardColumn> {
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

  @Column({ type: DataType.STRING(100), allowNull: false })
  name: string;

  @Default('#635BDB')
  @Column({ type: DataType.STRING(20), allowNull: false })
  color: string;

  @Default(0)
  @Column({ type: DataType.INTEGER, allowNull: false })
  sortOrder: number;

  @Default([])
  @Column({ type: DataType.JSON, allowNull: false })
  mappedStatusIds: string[];

  @Column({ type: DataType.INTEGER, allowNull: true })
  wipLimit: number | null;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}
