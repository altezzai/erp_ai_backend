import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { StatusCategory } from './models/task-status.model';
import { TaskTypesService } from './task-types.service';

@ApiTags('Task Configuration')
@ApiBearerAuth()
@Controller('task-config')
export class TaskTypesController {
  constructor(private readonly service: TaskTypesService) {}

  @Get('types')
  @ApiOperation({ summary: 'List configurable task types for the organization' })
  findTypes(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findAllTypes(user.organizationId);
  }

  @Post('types')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Create a custom task type' })
  createType(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: { name: string; icon?: string; color?: string; isSubtaskType?: boolean },
  ) {
    return this.service.createType(user, dto);
  }

  @Get('statuses')
  @ApiOperation({ summary: 'List configurable task statuses for the organization' })
  findStatuses(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findAllStatuses(user.organizationId);
  }

  @Post('statuses')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Create a custom task status' })
  createStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    dto: { name: string; category: StatusCategory; color?: string; sortOrder?: number; isClosed?: boolean },
  ) {
    return this.service.createStatus(user, dto);
  }
}
