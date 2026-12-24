import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateTeamDto {
  @ApiProperty({ example: 'Frontend Platform' })
  @IsString()
  @MaxLength(120)
  name: string;

  @ApiProperty({ example: 'FE-PLAT' })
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
  departmentId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  leaderEmployeeId?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('4', { each: true })
  memberIds?: string[];
}

export class UpdateTeamDto {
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
  departmentId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID('4')
  leaderEmployeeId?: string | null;

  @ApiPropertyOptional({ enum: ['active', 'inactive'] })
  @IsOptional()
  @IsIn(['active', 'inactive'])
  status?: 'active' | 'inactive';
}

export class TeamMemberActionDto {
  @ApiProperty()
  @IsUUID('4')
  employeeId: string;

  @ApiPropertyOptional({ default: 'member' })
  @IsOptional()
  @IsString()
  roleInTeam?: string;

  @ApiPropertyOptional({ description: 'Target team ID for member transfer' })
  @IsOptional()
  @IsUUID('4')
  targetTeamId?: string;
}
