import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { AuditGovernanceService } from './audit-governance.service';

@ApiTags('Audit & Governance')
@ApiBearerAuth()
@Controller('audit')
export class AuditGovernanceController {
  constructor(private readonly service: AuditGovernanceService) {}

  @Get('events')
  @RequirePermissions('audit.view')
  listEvents(
    @CurrentUser() user: RequestUser,
    @Query('eventType') eventType?: string,
    @Query('entityType') entityType?: string,
    @Query('userId') userId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ) {
    return this.service.listEvents(user, {
      eventType,
      entityType,
      userId,
      from,
      to,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get('events/:id')
  @RequirePermissions('audit.view')
  getEvent(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getEventById(user, id);
  }

  @Get('reports')
  @RequirePermissions('audit.view')
  getReports(@CurrentUser() user: RequestUser) {
    return this.service.getSummaryReport(user);
  }

  @Post('retention-policies')
  @RequirePermissions('audit.view')
  upsertRetention(
    @CurrentUser() user: RequestUser,
    @Body() dto: { entityType: string; retentionDays: number; autoArchive?: boolean },
  ) {
    return this.service.upsertRetentionPolicy(user, dto);
  }
}
