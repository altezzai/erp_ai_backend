import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

const ALLOWED_ATTENDANCE_STATUSES = [
  'present',
  'late',
  'half_day',
  'absent',
  'on_leave',
  'wfh',
] as const;

export type EditableAttendanceStatus = (typeof ALLOWED_ATTENDANCE_STATUSES)[number];

export class CheckInDto {
  @ApiPropertyOptional({ enum: ['office', 'wfh', 'remote'], default: 'office' })
  @IsOptional()
  @IsIn(['office', 'wfh', 'remote'])
  workMode?: 'office' | 'wfh' | 'remote';

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({ example: 12.9716 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @ApiPropertyOptional({ example: 77.5946 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @ApiPropertyOptional({ example: 15 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  accuracyMeters?: number;
}

export class UpdateAttendanceRecordDto {
  @ApiPropertyOptional({ nullable: true, example: '2026-12-30T09:00:00.000Z' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsISO8601()
  checkInAt?: string | null;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-30T18:00:00.000Z' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsISO8601()
  checkOutAt?: string | null;

  @ApiPropertyOptional({ enum: ALLOWED_ATTENDANCE_STATUSES })
  @IsOptional()
  @IsIn(ALLOWED_ATTENDANCE_STATUSES)
  status?: EditableAttendanceStatus;

  @ApiPropertyOptional({ enum: ['office', 'wfh', 'remote'] })
  @IsOptional()
  @IsIn(['office', 'wfh', 'remote'])
  workMode?: 'office' | 'wfh' | 'remote';

  @ApiPropertyOptional({ nullable: true, maxLength: 1000 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class UpsertAttendanceRecordDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsUUID('4')
  employeeId: string;

  @ApiPropertyOptional({ example: '2026-12-30' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'attendanceDate must be in YYYY-MM-DD format' })
  attendanceDate: string;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-30T09:00:00.000Z' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsISO8601()
  checkInAt?: string | null;

  @ApiPropertyOptional({ nullable: true, example: '2026-12-30T18:00:00.000Z' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsISO8601()
  checkOutAt?: string | null;

  @ApiPropertyOptional({ enum: ALLOWED_ATTENDANCE_STATUSES })
  @IsIn(ALLOWED_ATTENDANCE_STATUSES)
  status: EditableAttendanceStatus;

  @ApiPropertyOptional({ enum: ['office', 'wfh', 'remote'], default: 'office' })
  @IsOptional()
  @IsIn(['office', 'wfh', 'remote'])
  workMode?: 'office' | 'wfh' | 'remote';

  @ApiPropertyOptional({ nullable: true, maxLength: 1000 })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export class UpdateDefaultWeeklyTargetDto {
  @ApiPropertyOptional({ example: 40, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(100)
  defaultWeeklyTargetHours: number;
}

export class UpsertWeeklyTargetOverrideDto {
  @ApiPropertyOptional({ example: '2026-12-28', description: 'Any date in the target week (normalized to Monday)' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'weekStartDate must be in YYYY-MM-DD format' })
  weekStartDate: string;

  @ApiPropertyOptional({ nullable: true, format: 'uuid', description: 'Omit or pass null for an org-wide week override' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsUUID('4')
  employeeId?: string | null;

  @ApiPropertyOptional({ example: 32, minimum: 0, maximum: 100 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  targetHours: number;

  @ApiPropertyOptional({ nullable: true, maxLength: 255, example: 'Public holiday on Friday' })
  @IsOptional()
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(255)
  reason?: string | null;
}

export class CreateWfhRequestDto {
  @ApiPropertyOptional({ example: '2027-01-02' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'startDate must be in YYYY-MM-DD format' })
  startDate: string;

  @ApiPropertyOptional({ example: '2027-01-02' })
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'endDate must be in YYYY-MM-DD format' })
  endDate: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  reason: string;
}
