import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { DocumentManagementService } from './document-management.service';

@ApiTags('Documents & Contracts')
@ApiBearerAuth()
@Controller()
export class DocumentManagementController {
  constructor(private readonly service: DocumentManagementService) {}

  @Get('documents/folders')
  @RequirePermissions('documents.view')
  listFolders(@CurrentUser() user: RequestUser) {
    return this.service.listFolders(user);
  }

  @Post('documents/folders')
  @RequirePermissions('documents.manage')
  createFolder(@CurrentUser() user: RequestUser, @Body() dto: any) {
    return this.service.createFolder(user, dto);
  }

  @Get('documents')
  @RequirePermissions('documents.view')
  listDocuments(
    @CurrentUser() user: RequestUser,
    @Query('category') category?: string,
    @Query('search') search?: string,
    @Query('folderId') folderId?: string,
  ) {
    return this.service.listDocuments(user, { category, search, folderId });
  }

  @Post('documents')
  @RequirePermissions('documents.manage')
  createDocument(@CurrentUser() user: RequestUser, @Body() dto: any) {
    return this.service.createDocument(user, dto);
  }

  @Get('documents/:id')
  @RequirePermissions('documents.view')
  getDocument(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getDocumentWithVersions(user, id);
  }

  @Post('documents/:id/versions')
  @RequirePermissions('documents.manage')
  addVersion(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: any) {
    return this.service.addVersion(user, id, dto);
  }

  @Get('contracts/expiring')
  @RequirePermissions('documents.view')
  expiringContracts(@CurrentUser() user: RequestUser, @Query('days') days?: string) {
    return this.service.getExpiringContracts(user, days ? Number(days) : 45);
  }

  @Get('contracts')
  @RequirePermissions('documents.view')
  listContracts(@CurrentUser() user: RequestUser) {
    return this.service.listContracts(user);
  }

  @Post('contracts')
  @RequirePermissions('documents.manage')
  createContract(@CurrentUser() user: RequestUser, @Body() dto: any) {
    return this.service.createContract(user, dto);
  }

  @Patch('contracts/:id')
  @RequirePermissions('documents.manage')
  updateContract(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: any) {
    return this.service.updateContract(user, id, dto);
  }
}
