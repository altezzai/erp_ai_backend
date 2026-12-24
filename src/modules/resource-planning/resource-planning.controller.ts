import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { ResourcePlanningService } from './resource-planning.service';

@ApiTags('Resource & Capacity Planning')
@ApiBearerAuth()
@Controller('resource-planning')
export class ResourcePlanningController {
  constructor(private readonly service: ResourcePlanningService) {}

  @Get('capacity')
  @RequirePermissions('resources.view')
  capacity(@CurrentUser() user: RequestUser) {
    return this.service.getCapacityOverview(user);
  }

  @Get('allocations')
  @RequirePermissions('resources.view')
  list(@CurrentUser() user: RequestUser, @Query('projectId') projectId?: string) {
    return this.service.listAllocations(user, projectId);
  }

  @Post('allocations')
  @RequirePermissions('resources.manage')
  create(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createAllocation(user, dto);
  }

  @Patch('allocations/:id')
  @RequirePermissions('resources.manage')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.service.updateAllocation(user, id, dto);
  }
}
