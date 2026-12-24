import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { AdvancedReportingService } from './advanced-reporting.service';

@ApiTags('Enterprise BI Reporting')
@ApiBearerAuth()
@Controller('bi-reports')
export class AdvancedReportingController {
  constructor(private readonly service: AdvancedReportingService) {}

  @Get('templates')
  @RequirePermissions('bi_reports.view')
  listTemplates(@CurrentUser() user: RequestUser) {
    return this.service.listTemplates(user);
  }

  @Post('templates')
  @RequirePermissions('bi_reports.manage')
  createTemplate(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createTemplate(user, dto);
  }

  @Get('run')
  @RequirePermissions('bi_reports.view')
  run(@CurrentUser() user: RequestUser, @Query('category') category: any = 'project') {
    return this.service.runReport(user, category);
  }

  @Get('export-csv')
  @RequirePermissions('bi_reports.view')
  exportCsv(@CurrentUser() user: RequestUser, @Query('category') category: any = 'project') {
    return this.service.exportCsv(user, category);
  }
}
