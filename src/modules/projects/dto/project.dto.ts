import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PriorityLevel, ProjectStatus, ProjectVisibility } from '../models/project.model';

export const PROJECT_STATUSES: ProjectStatus[] = [
  'planning',
  'not_started',
  'in_progress',
  'on_hold',
  'under_review',
  'completed',
  'cancelled',
  'archived',
];

export const PRIORITIES: PriorityLevel[] = ['lowest', 'low', 'medium', 'high', 'highest'];

export class CreateProjectDto {
  @ApiProperty({ example: 'Customer Portal Redesign' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name: string;

  @ApiProperty({ example: 'WEB', description: 'Unique 2-10 uppercase alphanumeric key per organization' })
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9]{1,9}$/, {
    message: 'Project key must be 2-10 alphanumeric characters starting with a letter',
  })
  projectKey: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  categoryId?: string | null;

  @ApiPropertyOptional({ default: 'Software Development' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  projectType?: string;

  @ApiPropertyOptional({ enum: PRIORITIES, default: 'medium' })
  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: PriorityLevel;

  @ApiPropertyOptional({ enum: PROJECT_STATUSES, default: 'planning' })
  @IsOptional()
  @IsIn(PROJECT_STATUSES)
  status?: ProjectStatus;

  @ApiPropertyOptional({ example: '2026-03-01' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-09-30' })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  projectManagerId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  projectLeadId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  departmentId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  teamId?: string | null;

  @ApiPropertyOptional({ enum: ['organization', 'private', 'team'], default: 'organization' })
  @IsOptional()
  @IsIn(['organization', 'private', 'team'])
  visibility?: ProjectVisibility;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  budget?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  goals?: string;
}

export class UpdateProjectDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  categoryId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(60)
  projectType?: string;

  @ApiPropertyOptional({ enum: PRIORITIES })
  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: PriorityLevel;

  @ApiPropertyOptional({ enum: PROJECT_STATUSES })
  @IsOptional()
  @IsIn(PROJECT_STATUSES)
  status?: ProjectStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  endDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  projectManagerId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  projectLeadId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  departmentId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  teamId?: string | null;

  @ApiPropertyOptional({ enum: ['organization', 'private', 'team'] })
  @IsOptional()
  @IsIn(['organization', 'private', 'team'])
  visibility?: ProjectVisibility;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  budget?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  goals?: string;
}

export class CloneProjectDto {
  @ApiProperty({ example: 'Customer Portal v2' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name: string;

  @ApiProperty({ example: 'WEB2' })
  @IsString()
  @Matches(/^[A-Za-z][A-Za-z0-9]{1,9}$/)
  projectKey: string;
}
