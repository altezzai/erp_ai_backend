import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ManagementAlertsService } from './management-alerts.service';

@ApiTags('Smart Alerts & Risk Detection')
@ApiBearerAuth()
@Controller('alerts')
export class ManagementAlertsController {
  constructor(private readonly service: ManagementAlertsService) {}

  @Get()
  @RequirePermissions('alerts.view')
  @ApiOperation({ summary: 'List operational risk alerts with rule evidence' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query() query: { status?: string; severity?: string; category?: string },
  ) {
    return this.service.findAll(user, query);
  }

  @Post('scan')
  @RequirePermissions('alerts.manage')
  @ApiOperation({ summary: 'Run smart risk detection rules against live organization data' })
  scan(@CurrentUser() user: AuthenticatedUser) {
    return this.service.scanAndGenerate(user);
  }

  @Patch(':id')
  @RequirePermissions('alerts.manage')
  @ApiOperation({ summary: 'Acknowledge, resolve, or dismiss an alert' })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: { status: 'acknowledged' | 'in_progress' | 'resolved' | 'dismissed'; resolutionNotes?: string },
  ) {
    return this.service.updateStatus(user, id, dto);
  }
}
