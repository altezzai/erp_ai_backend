import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { MilestoneStatus } from '../models/project-milestone.model';

export class CreateMilestoneDto {
  @ApiProperty({ example: 'Beta Release' })
  @IsString()
  @MaxLength(150)
  name: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dueDate?: string;

  @ApiPropertyOptional({ enum: ['upcoming', 'in_progress', 'completed', 'delayed'], default: 'upcoming' })
  @IsOptional()
  @IsIn(['upcoming', 'in_progress', 'completed', 'delayed'])
  status?: MilestoneStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  ownerEmployeeId?: string | null;
}

export class UpdateMilestoneDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @ApiPropertyOptional({ enum: ['upcoming', 'in_progress', 'completed', 'delayed'] })
  @IsOptional()
  @IsIn(['upcoming', 'in_progress', 'completed', 'delayed'])
  status?: MilestoneStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  ownerEmployeeId?: string | null;
}
