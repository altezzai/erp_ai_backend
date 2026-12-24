import { Controller, Get, Param } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ProjectDashboardService } from './project-dashboard.service';

@ApiTags('Project Dashboard')
@ApiBearerAuth()
@Controller('projects/:projectId/dashboard')
export class ProjectDashboardController {
  constructor(private readonly service: ProjectDashboardService) {}

  @Get()
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Get project overview stats, progress, deadlines, milestones, and activity' })
  getDashboard(@CurrentUser() user: AuthenticatedUser, @Param('projectId') projectId: string) {
    return this.service.getDashboard(user, projectId);
  }
}
