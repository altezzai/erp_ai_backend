import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { EnterpriseSettingsService } from './enterprise-settings.service';

@ApiTags('Enterprise Settings')
@ApiBearerAuth()
@Controller('enterprise-settings')
export class EnterpriseSettingsController {
  constructor(private readonly service: EnterpriseSettingsService) {}

  @Get('custom-fields')
  listCustomFields(@CurrentUser() user: RequestUser, @Query('entityType') entityType?: string) {
    return this.service.listCustomFields(user, entityType);
  }

  @Post('custom-fields')
  @RequirePermissions('organization:edit')
  createCustomField(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createCustomField(user, dto);
  }

  @Delete('custom-fields/:id')
  @RequirePermissions('organization:edit')
  deleteCustomField(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.deleteCustomField(user, id);
  }

  @Get('templates')
  listTemplates(@CurrentUser() user: RequestUser, @Query('templateType') templateType?: string) {
    return this.service.listTemplates(user, templateType);
  }

  @Post('templates')
  @RequirePermissions('organization:edit')
  createTemplate(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createTemplate(user, dto);
  }
}
