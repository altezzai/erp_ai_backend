import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PriorityLevel } from '../../projects/models/project.model';
import { TaskLinkType } from '../../task-dependencies/models/task-dependency.model';

const PRIORITIES: PriorityLevel[] = ['lowest', 'low', 'medium', 'high', 'highest'];

export class CreateTaskDto {
  @ApiProperty({ example: 'Design login page' })
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  title: string;

  @ApiProperty()
  @IsUUID('4')
  projectId: string;

  @ApiPropertyOptional({ description: 'Defaults to organization "Task" type if omitted' })
  @IsOptional()
  @IsUUID('4')
  taskTypeId?: string;

  @ApiPropertyOptional({ enum: PRIORITIES, default: 'medium' })
  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: PriorityLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ type: [String], description: 'Employee IDs assigned to task; first is primary if primaryAssigneeId omitted' })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  assigneeIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  primaryAssigneeId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  reporterEmployeeId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  statusId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  parentTaskId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  milestoneId?: string | null;

  @ApiPropertyOptional({ example: '2026-03-01' })
  @IsOptional()
  @IsString()
  startDate?: string | null;

  @ApiPropertyOptional({ example: '2026-03-15' })
  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  estimatedHours?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  storyPoints?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  acceptanceCriteria?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  epicId?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  labelIds?: string[];

  @ApiPropertyOptional({ type: [String], description: 'Initial checklist item titles' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  checklistItems?: string[];

  @ApiPropertyOptional({ type: [String], description: 'User IDs to add as watchers' })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  watcherUserIds?: string[];
}

export class UpdateTaskDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  taskTypeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  statusId?: string;

  @ApiPropertyOptional({ enum: PRIORITIES })
  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: PriorityLevel;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  milestoneId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  parentTaskId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  estimatedHours?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  storyPoints?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  acceptanceCriteria?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  epicId?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  labelIds?: string[];
}

export class UpdateTaskStatusDto {
  @ApiProperty()
  @IsUUID('4')
  statusId: string;
}

export class UpdateTaskAssigneesDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  assigneeIds: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  primaryAssigneeId?: string | null;
}

export class BulkTaskActionDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @IsUUID('4', { each: true })
  taskIds: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  statusId?: string;

  @ApiPropertyOptional({ enum: PRIORITIES })
  @IsOptional()
  @IsIn(PRIORITIES)
  priority?: PriorityLevel;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  assigneeIds?: string[];
}

export class CreateChecklistItemDto {
  @ApiProperty({ example: 'Complete unit tests' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  title: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  checklistId?: string;
}

export class UpdateChecklistItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isCompleted?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  sortOrder?: number;
}

export class CreateTaskDependencyDto {
  @ApiProperty()
  @IsUUID('4')
  targetTaskId: string;

  @ApiProperty({
    enum: [
      'blocks',
      'blocked_by',
      'relates_to',
      'duplicates',
      'is_duplicated_by',
      'depends_on',
      'parent_of',
      'child_of',
    ],
  })
  @IsIn([
    'blocks',
    'blocked_by',
    'relates_to',
    'duplicates',
    'is_duplicated_by',
    'depends_on',
    'parent_of',
    'child_of',
  ])
  linkType: TaskLinkType;
}
