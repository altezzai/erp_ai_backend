import { Body, Controller, Delete, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { IntegrationsService } from './integrations.service';

@ApiTags('Third-Party Integrations')
@ApiBearerAuth()
@Controller('integrations')
export class IntegrationsController {
  constructor(private readonly service: IntegrationsService) {}

  @Get('providers')
  getProviders() {
    return this.service.getProviders();
  }

  @Get()
  @RequirePermissions('integrations.manage')
  listConnected(@CurrentUser() user: RequestUser) {
    return this.service.listConnected(user);
  }

  @Post(':provider/connect')
  @RequirePermissions('integrations.manage')
  connect(@CurrentUser() user: RequestUser, @Param('provider') provider: string, @Body() dto: any) {
    return this.service.connect(user, provider, dto);
  }

  @Delete(':id')
  @RequirePermissions('integrations.manage')
  disconnect(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.disconnect(user, id);
  }

  @Get(':id/sync-history')
  @RequirePermissions('integrations.manage')
  syncHistory(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getSyncHistory(user, id);
  }

  @Get('tasks/:taskId/dev-links')
  listDevLinks(@CurrentUser() user: RequestUser, @Param('taskId') taskId: string) {
    return this.service.listTaskDevLinks(user, taskId);
  }
}
