import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateSprintDto {
  @ApiProperty()
  @IsUUID('4')
  boardId: string;

  @ApiProperty({ example: 'Sprint 2 – Workflows & Time Tracking' })
  @IsString()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  goal?: string;

  @ApiPropertyOptional({ example: '2026-03-15' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-03-29' })
  @IsOptional()
  @IsString()
  endDate?: string;
}

export class UpdateSprintDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  goal?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  endDate?: string;
}

export class CompleteSprintDto {
  @ApiProperty({ enum: ['backlog', 'next_sprint'], default: 'backlog' })
  @IsIn(['backlog', 'next_sprint'])
  incompleteAction: 'backlog' | 'next_sprint';

  @ApiPropertyOptional({ description: 'Required when incompleteAction is next_sprint' })
  @IsOptional()
  @IsUUID('4')
  targetSprintId?: string;
}
