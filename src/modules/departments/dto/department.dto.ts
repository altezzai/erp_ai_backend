import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateDepartmentDto {
  @ApiProperty({ example: 'Platform Engineering' })
  @IsString()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'PLAT' })
  @IsString()
  @MaxLength(50)
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  parentDepartmentId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  headEmployeeId?: string | null;
}

export class UpdateDepartmentDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  parentDepartmentId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  headEmployeeId?: string | null;

  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: 'active' | 'inactive';
}

export class DepartmentEmployeeActionDto {
  @ApiProperty()
  @IsUUID('4')
  employeeId: string;

  @ApiPropertyOptional({ description: 'Target department ID when transferring an employee' })
  @IsOptional()
  @IsUUID('4')
  targetDepartmentId?: string;
}
