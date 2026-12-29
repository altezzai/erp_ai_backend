import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import {
  CreateEmployeeDto,
  UpdateEmployeeDto,
  UpdateEmployeeStatusDto,
} from './dto/employee.dto';
import { EmployeesService } from './employees.service';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

@ApiTags('Employees')
@ApiBearerAuth()
@Controller('employees')
export class EmployeesController {
  constructor(
    private readonly employeesService: EmployeesService,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  @Post()
  @RequirePermissions('employees:create')
  @ApiOperation({ summary: 'Add a new employee (with optional account invitation)' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateEmployeeDto) {
    return this.employeesService.create(user, dto);
  }

  @Get()
  @RequirePermissions('employees:view')
  @ApiOperation({ summary: 'List employees with search, filters, sorting, and pagination' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query()
    query: PaginationQueryDto & {
      departmentId?: string;
      designationId?: string;
      employmentStatus?: string;
      employmentType?: string;
    },
  ) {
    return this.employeesService.findAll(user.organizationId, query);
  }

  @Get('trash')
  @RequirePermissions('employees:delete')
  @ApiOperation({ summary: 'List soft-deleted employees in Trash' })
  findTrash(@CurrentUser() user: AuthenticatedUser) {
    return this.employeesService.findTrash(user.organizationId);
  }

  @Get('export/csv')
  @RequirePermissions('employees:export')
  @Header('Content-Type', 'text/csv')
  @ApiOperation({ summary: 'Export organization employees as CSV' })
  async exportCsv(@CurrentUser() user: AuthenticatedUser, @Res() res: Response) {
    const csv = await this.employeesService.exportCsv(user.organizationId);
    res.setHeader('Content-Disposition', 'attachment; filename="employees.csv"');
    res.send(csv);
  }

  @Post('import/csv')
  @RequirePermissions('employees:create')
  @ApiOperation({ summary: 'Bulk import employees from CSV' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  importCsv(@CurrentUser() user: AuthenticatedUser, @UploadedFile() file: Express.Multer.File) {
    return this.employeesService.importCsv(user, file);
  }

  @Get(':id')
  @RequirePermissions('employees:view')
  @ApiOperation({ summary: 'Get complete employee profile' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.employeesService.findOne(user.organizationId, id);
  }

  @Get(':id/activity')
  @RequirePermissions('employees:view')
  @ApiOperation({ summary: 'Get employee activity history' })
  activity(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.activityLogsService.findAll(user.organizationId, {
      entityType: 'employee',
      entityId: id,
      page: 1,
      limit: 30,
    });
  }

  @Patch(':id')
  @RequirePermissions('employees:edit')
  @ApiOperation({ summary: 'Update employee details' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeDto,
  ) {
    return this.employeesService.update(user, id, dto);
  }

  @Patch(':id/status')
  @RequirePermissions('employees:edit')
  @ApiOperation({ summary: 'Activate, deactivate, or update employee employment status' })
  updateStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeStatusDto,
  ) {
    return this.employeesService.updateStatus(user, id, dto.employmentStatus);
  }

  @Delete(':id')
  @RequirePermissions('employees:delete')
  @ApiOperation({ summary: 'Soft delete an employee' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.employeesService.remove(user, id);
  }

  @Post(':id/restore')
  @RequirePermissions('employees:delete')
  @ApiOperation({ summary: 'Restore a soft-deleted employee from Trash' })
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.employeesService.restore(user, id);
  }

  @Delete(':id/permanent')
  @RequirePermissions('employees:delete')
  @ApiOperation({ summary: 'Permanently delete an employee and clean up dependent records' })
  permanentDelete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.employeesService.permanentDelete(user, id);
  }

  @Post(':id/photo')
  @RequirePermissions('employees:edit')
  @ApiOperation({ summary: 'Upload employee profile photo' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadPhoto(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.employeesService.uploadPhoto(user, id, file);
  }

  @Post(':id/documents')
  @RequirePermissions('employees:edit')
  @ApiOperation({ summary: 'Upload a document to an employee profile' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('title') title?: string,
    @Body('category') category?: string,
  ) {
    return this.employeesService.uploadDocument(user, id, file, title, category);
  }

  @Delete(':id/documents/:docId')
  @RequirePermissions('employees:edit')
  @ApiOperation({ summary: 'Delete an employee document' })
  deleteDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Param('docId') docId: string,
  ) {
    return this.employeesService.deleteDocument(user, id, docId);
  }
}
