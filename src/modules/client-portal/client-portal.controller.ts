import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { ClientPortalService } from './client-portal.service';

@ApiTags('Client Portal')
@ApiBearerAuth()
@Controller('client-portal')
export class ClientPortalController {
  constructor(private readonly service: ClientPortalService) {}

  @Post('access')
  @RequirePermissions('client_portal.manage')
  grantAccess(@CurrentUser() user: RequestUser, @Body() dto: any) {
    return this.service.grantAccess(user, dto);
  }

  @Get('dashboard')
  dashboard(@CurrentUser() user: RequestUser) {
    return this.service.getDashboard(user);
  }

  @Get('projects')
  projects(@CurrentUser() user: RequestUser) {
    return this.service.getClientProjects(user);
  }

  @Get('projects/:id')
  projectDetail(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getClientProjectDetail(user, id);
  }

  @Post('deliverable-approvals')
  @RequirePermissions('client_portal.manage')
  createDeliverable(@CurrentUser() user: RequestUser, @Body() dto: any) {
    return this.service.createDeliverable(user, dto);
  }

  @Patch('deliverable-approvals/:id/review')
  reviewDeliverable(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: { decision: 'approved' | 'changes_requested'; feedbackNote?: string },
  ) {
    return this.service.reviewDeliverable(user, id, dto);
  }

  @Post('support-requests')
  createSupportRequest(@CurrentUser() user: RequestUser, @Body() dto: any) {
    return this.service.createSupportRequest(user, dto);
  }
}
