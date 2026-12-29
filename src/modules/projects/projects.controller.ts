import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { memoryStorage } from 'multer';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CloneProjectDto, CreateProjectDto, UpdateProjectDto } from './dto/project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@ApiBearerAuth()
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @RequirePermissions('project.create')
  @ApiOperation({ summary: 'Create a new project with unique organization-scoped project key' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProjectDto) {
    return this.projectsService.create(user, dto);
  }

  @Get()
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'List projects with search, filters, sorting, pagination, and progress' })
  findAll(
    @CurrentUser() user: AuthenticatedUser,
    @Query()
    query: PaginationQueryDto & {
      status?: string;
      categoryId?: string;
      priority?: string;
      projectManagerId?: string;
      includeArchived?: string;
    },
  ) {
    return this.projectsService.findAll(user, query);
  }

  @Get('trash')
  @RequirePermissions('project.delete')
  @ApiOperation({ summary: 'List soft-deleted projects in Trash' })
  findTrash(@CurrentUser() user: AuthenticatedUser) {
    return this.projectsService.findTrash(user);
  }

  @Get(':id')
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'Get project details and member directory' })
  findOne(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.projectsService.findOne(user, id);
  }

  @Patch(':id')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Update project details, status, manager, or visibility' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('project.delete')
  @ApiOperation({ summary: 'Soft delete a project (with dependency validation)' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.projectsService.remove(user, id);
  }

  @Post(':id/archive')
  @RequirePermissions('project.archive')
  @ApiOperation({ summary: 'Archive a project' })
  archive(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.projectsService.archive(user, id);
  }

  @Post(':id/restore')
  @RequirePermissions('project.delete')
  @ApiOperation({ summary: 'Restore a soft-deleted or archived project' })
  restore(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.projectsService.restore(user, id);
  }

  @Delete(':id/permanent')
  @RequirePermissions('project.delete')
  @ApiOperation({ summary: 'Permanently delete a project and its dependent records' })
  permanentDelete(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.projectsService.permanentDelete(user, id);
  }

  @Post(':id/clone')
  @RequirePermissions('project.create')
  @ApiOperation({ summary: 'Clone project configuration into a new project' })
  clone(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CloneProjectDto,
  ) {
    return this.projectsService.clone(user, id, dto);
  }

  @Post(':id/logo')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Upload project logo' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  uploadLogo(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.projectsService.uploadLogo(user, id, file);
  }
}
