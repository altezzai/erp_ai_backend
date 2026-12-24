import { Body, Controller, Delete, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CreateProjectCategoryDto, UpdateProjectCategoryDto } from './dto/project-category.dto';
import { ProjectCategoriesService } from './project-categories.service';

@ApiTags('Project Categories')
@ApiBearerAuth()
@Controller('project-categories')
export class ProjectCategoriesController {
  constructor(private readonly service: ProjectCategoriesService) {}

  @Get()
  @RequirePermissions('project.view')
  @ApiOperation({ summary: 'List organization project categories' })
  findAll(@CurrentUser() user: AuthenticatedUser) {
    return this.service.findAll(user.organizationId);
  }

  @Post()
  @RequirePermissions('project.create')
  @ApiOperation({ summary: 'Create a project category' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProjectCategoryDto) {
    return this.service.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions('project.update')
  @ApiOperation({ summary: 'Update a project category' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateProjectCategoryDto,
  ) {
    return this.service.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('project.delete')
  @ApiOperation({ summary: 'Delete an unused project category' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }
}
