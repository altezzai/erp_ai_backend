import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { SkillManagementService } from './skill-management.service';

@ApiTags('Skills & Competency')
@ApiBearerAuth()
@Controller('skills')
export class SkillManagementController {
  constructor(private readonly service: SkillManagementService) {}

  @Get()
  @ApiOperation({ summary: 'List organization skill catalog' })
  catalog(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findCatalog(user.organizationId);
  }

  @Post()
  @RequirePermissions('skills.manage')
  @ApiOperation({ summary: 'Add a skill to the organization catalog' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: { name: string; category?: string }) {
    return this.service.createSkill(user, dto);
  }

  @Get('matrix')
  @ApiOperation({ summary: 'Get employee skill matrix' })
  matrix(@CurrentUser() user: AuthenticatedUser, @Query('employeeId') employeeId?: string) {
    return this.service.findEmployeeSkills(user.organizationId, employeeId);
  }

  @Post('assign')
  @ApiOperation({ summary: 'Assign or update an employee skill assessment' })
  assign(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    dto: { employeeId: string; skillId: string; level: 'beginner' | 'intermediate' | 'advanced' | 'expert'; notes?: string },
  ) {
    return this.service.assignSkill(user, dto);
  }

  @Patch('assessments/:id/verify')
  @RequirePermissions('skills.manage')
  @ApiOperation({ summary: 'Manager verifies an employee skill level' })
  verify(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.verifySkill(user, id);
  }

  @Post('gap-analysis')
  @RequirePermissions('workload.view')
  @ApiOperation({ summary: 'Analyze skill availability and gaps against project requirements' })
  gapAnalysis(
    @CurrentUser() user: AuthenticatedUser,
    @Body('requirements')
    requirements: Array<{ skillId: string; requiredLevel: 'beginner' | 'intermediate' | 'advanced' | 'expert' }>,
  ) {
    return this.service.analyzeGap(user.organizationId, requirements ?? []);
  }
}
