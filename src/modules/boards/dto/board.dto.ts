import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { BoardType, BoardVisibility } from '../models/board.model';

export class BoardColumnInputDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  id?: string;

  @ApiProperty({ example: 'In Progress' })
  @IsString()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ default: '#3985E8' })
  @IsOptional()
  @IsString()
  color?: string;

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  mappedStatusIds: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  wipLimit?: number | null;
}

export class CreateBoardDto {
  @ApiProperty()
  @IsUUID('4')
  projectId: string;

  @ApiProperty({ example: 'Delivery Kanban' })
  @IsString()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: ['kanban', 'scrum'], default: 'kanban' })
  @IsIn(['kanban', 'scrum'])
  boardType: BoardType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  teamId?: string | null;

  @ApiPropertyOptional({ enum: ['project', 'team', 'private'], default: 'project' })
  @IsOptional()
  @IsIn(['project', 'team', 'private'])
  visibility?: BoardVisibility;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  allowMultipleActiveSprints?: boolean;
}

export class UpdateBoardDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: ['project', 'team', 'private'] })
  @IsOptional()
  @IsIn(['project', 'team', 'private'])
  visibility?: BoardVisibility;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  filterConfig?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  cardConfig?: Record<string, unknown>;
}

export class UpdateBoardColumnsDto {
  @ApiProperty({ type: [BoardColumnInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BoardColumnInputDto)
  columns: BoardColumnInputDto[];
}

export class MoveBoardTaskDto {
  @ApiProperty()
  @IsUUID('4')
  taskId: string;

  @ApiProperty()
  @IsUUID('4')
  targetColumnId: string;

  @ApiPropertyOptional({ description: 'Optional explicit status ID if column maps multiple statuses' })
  @IsOptional()
  @IsUUID('4')
  targetStatusId?: string;

  @ApiPropertyOptional({ description: 'New fractional board rank' })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  newRank?: number;

  @ApiPropertyOptional({ description: 'Optional comment when workflow transition requires comment' })
  @IsOptional()
  @IsString()
  comment?: string;
}
