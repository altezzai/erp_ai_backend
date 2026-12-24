import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { AutomationEngineService } from './automation-engine.service';

@ApiTags('Automation Rules Engine')
@ApiBearerAuth()
@Controller('automation-rules')
export class AutomationEngineController {
  constructor(private readonly service: AutomationEngineService) {}

  @Get()
  @RequirePermissions('automation.view')
  @ApiOperation({ summary: 'List organization automation rules' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findAll(user.organizationId);
  }

  @Post()
  @RequirePermissions('automation.manage')
  @ApiOperation({ summary: 'Create a WHEN -> CONDITION -> ACTION automation rule' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: any) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions('automation.manage')
  @ApiOperation({ summary: 'Update or enable/disable an automation rule' })
  update(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: any) {
    return this.service.update(user, id, dto);
  }

  @Post(':id/test')
  @RequirePermissions('automation.manage')
  @ApiOperation({ summary: 'Dry-run test an automation rule against sample payload' })
  test(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body('payload') payload?: Record<string, unknown>,
  ) {
    return this.service.testRule(user, id, payload ?? {});
  }

  @Get(':id/executions')
  @RequirePermissions('automation.view')
  @ApiOperation({ summary: 'View execution audit history for an automation rule' })
  executions(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.getExecutions(user.organizationId, id);
  }
}
