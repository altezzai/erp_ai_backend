import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ProjectActivityService } from './project-activity.service';

@ApiTags('Project Activity')
@ApiBearerAuth()
@Controller('projects/:projectId/activities')
export class ProjectActivityController {
  constructor(private readonly projectActivityService: ProjectActivityService) {}

  @Get()
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Get chronological project activity feed' })
  findForProject(
    @CurrentUser() user: AuthenticatedUser,
    @Param('projectId') projectId: string,
    @Query() query: PaginationQueryDto & { activityType?: string; userId?: string },
  ) {
    return this.projectActivityService.findForProject(user.organizationId, projectId, query);
  }
}
