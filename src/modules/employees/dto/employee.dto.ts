import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateEmployeeDto {
  @ApiPropertyOptional({ example: 'EMP-0010' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  employeeCode?: string;

  @ApiProperty({ example: 'Priya' })
  @IsString()
  @MaxLength(100)
  firstName: string;

  @ApiProperty({ example: 'Sharma' })
  @IsString()
  @MaxLength(100)
  lastName: string;

  @ApiProperty({ example: 'priya.sharma@altezza.example.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional({ example: '1994-06-15' })
  @IsOptional()
  @IsString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  designationId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  departmentId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  reportingManagerId?: string | null;

  @ApiPropertyOptional({ example: '2026-01-10' })
  @IsOptional()
  @IsString()
  joiningDate?: string;

  @ApiPropertyOptional({
    enum: ['full_time', 'part_time', 'contract', 'intern', 'consultant'],
    default: 'full_time',
  })
  @IsOptional()
  @IsIn(['full_time', 'part_time', 'contract', 'intern', 'consultant'])
  employmentType?: 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant';

  @ApiPropertyOptional({
    enum: ['active', 'inactive', 'on_leave', 'probation', 'terminated'],
    default: 'active',
  })
  @IsOptional()
  @IsIn(['active', 'inactive', 'on_leave', 'probation', 'terminated'])
  employmentStatus?: 'active' | 'inactive' | 'on_leave' | 'probation' | 'terminated';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  workLocation?: string;

  @ApiPropertyOptional({
    enum: ['office_only', 'hybrid', 'remote'],
    default: 'office_only',
  })
  @IsOptional()
  @IsIn(['office_only', 'hybrid', 'remote'])
  workPolicy?: 'office_only' | 'hybrid' | 'remote';

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  experienceYears?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  emergencyContact?: { name: string; relationship: string; phone: string };

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  address?: { street?: string; city?: string; state?: string; country?: string; postalCode?: string };

  @ApiPropertyOptional({
    default: false,
    description: 'Explicitly send an account invitation email (never auto-creates login without opt-in)',
  })
  @IsOptional()
  @IsBoolean()
  sendInvitation?: boolean;

  @ApiPropertyOptional({ description: 'Role ID to assign when sending invitation' })
  @IsOptional()
  @IsUUID('4')
  inviteRoleId?: string;
}

export class UpdateEmployeeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  gender?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  dateOfBirth?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  designationId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  departmentId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  reportingManagerId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  joiningDate?: string;

  @ApiPropertyOptional({ enum: ['full_time', 'part_time', 'contract', 'intern', 'consultant'] })
  @IsOptional()
  @IsIn(['full_time', 'part_time', 'contract', 'intern', 'consultant'])
  employmentType?: 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant';

  @ApiPropertyOptional({ enum: ['active', 'inactive', 'on_leave', 'probation', 'terminated'] })
  @IsOptional()
  @IsIn(['active', 'inactive', 'on_leave', 'probation', 'terminated'])
  employmentStatus?: 'active' | 'inactive' | 'on_leave' | 'probation' | 'terminated';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  workLocation?: string;

  @ApiPropertyOptional({
    enum: ['office_only', 'hybrid', 'remote'],
    default: 'office_only',
  })
  @IsOptional()
  @IsIn(['office_only', 'hybrid', 'remote'])
  workPolicy?: 'office_only' | 'hybrid' | 'remote';

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  experienceYears?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  emergencyContact?: { name: string; relationship: string; phone: string };

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  address?: { street?: string; city?: string; state?: string; country?: string; postalCode?: string };
}

export class UpdateEmployeeStatusDto {
  @ApiProperty({ enum: ['active', 'inactive', 'on_leave', 'probation', 'terminated'] })
  @IsIn(['active', 'inactive', 'on_leave', 'probation', 'terminated'])
  employmentStatus: 'active' | 'inactive' | 'on_leave' | 'probation' | 'terminated';
}
