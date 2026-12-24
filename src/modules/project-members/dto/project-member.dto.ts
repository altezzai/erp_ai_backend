import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID } from 'class-validator';
import { ProjectMemberRole } from '../models/project-member.model';

export const PROJECT_MEMBER_ROLES: ProjectMemberRole[] = [
  'project_manager',
  'project_lead',
  'developer',
  'designer',
  'tester',
  'contributor',
  'viewer',
];

export class AddProjectMemberDto {
  @ApiPropertyOptional({ description: 'Single employee ID to add' })
  @IsOptional()
  @IsUUID('4')
  employeeId?: string;

  @ApiPropertyOptional({ description: 'Team ID to bulk-add all active team members' })
  @IsOptional()
  @IsUUID('4')
  teamId?: string;

  @ApiPropertyOptional({ enum: PROJECT_MEMBER_ROLES, default: 'contributor' })
  @IsOptional()
  @IsIn(PROJECT_MEMBER_ROLES)
  projectRole?: ProjectMemberRole;
}

export class UpdateProjectMemberRoleDto {
  @ApiProperty({ enum: PROJECT_MEMBER_ROLES })
  @IsIn(PROJECT_MEMBER_ROLES)
  projectRole: ProjectMemberRole;
}
