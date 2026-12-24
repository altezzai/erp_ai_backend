import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { SettingsService } from './settings.service';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get('workspace')
  @ApiOperation({ summary: 'Get workspace configuration settings' })
  getWorkspace(@CurrentUser() user: AuthenticatedUser) {
    return this.settingsService.getWorkspaceSettings(user.organizationId);
  }

  @Patch('workspace')
  @RequirePermissions('settings:edit')
  @ApiOperation({ summary: 'Update workspace configuration settings' })
  updateWorkspace(
    @CurrentUser() user: AuthenticatedUser,
    @Body() patch: Record<string, unknown>,
  ) {
    return this.settingsService.updateWorkspaceSettings(user, patch);
  }
}
