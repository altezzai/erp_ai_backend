import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { PlatformAdminService } from './platform-admin.service';

@ApiTags('SaaS Platform Administration')
@ApiBearerAuth()
@Controller('platform')
export class PlatformAdminController {
  constructor(private readonly service: PlatformAdminService) {}

  @Get('subscription-plans')
  listPlans() {
    return this.service.listPlans();
  }

  @Post('subscription-plans')
  @RequirePermissions('platform.admin')
  createPlan(@Body() dto: Record<string, any>) {
    return this.service.createPlan(dto);
  }

  @Get('organizations')
  @RequirePermissions('platform.admin')
  listOrganizations() {
    return this.service.listOrganizations();
  }

  @Get('subscriptions')
  @RequirePermissions('platform.admin')
  listSubscriptions() {
    return this.service.listSubscriptions();
  }

  @Get('usage')
  @RequirePermissions('platform.admin')
  usage() {
    return this.service.getPlatformUsageSummary();
  }

  @Patch('organizations/:id/status')
  @RequirePermissions('platform.admin')
  updateOrgStatus(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: { status: 'active' | 'inactive' },
  ) {
    return this.service.updateOrganizationStatus(user, id, dto.status);
  }

  @Post('support-access')
  @RequirePermissions('platform.admin')
  requestSupportAccess(
    @CurrentUser() user: RequestUser,
    @Body() dto: { organizationId: string; reason: string; durationHours?: number },
  ) {
    return this.service.requestSupportAccess(user, dto);
  }
}
