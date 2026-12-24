import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CreateDesignationDto, UpdateDesignationDto } from './dto/designation.dto';
import { DesignationsService } from './designations.service';

@ApiTags('Designations')
@ApiBearerAuth()
@Controller('designations')
export class DesignationsController {
  constructor(private readonly designationsService: DesignationsService) {}

  @Get()
  @ApiOperation({ summary: 'List organization designations' })
  findAll(@CurrentUser() user: AuthenticatedUser, @Query('search') search?: string) {
    return this.designationsService.findAll(user.organizationId, search);
  }

  @Post()
  @RequirePermissions('designations:create')
  @ApiOperation({ summary: 'Create a designation' })
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateDesignationDto) {
    return this.designationsService.create(user, dto);
  }

  @Patch(':id')
  @RequirePermissions('designations:edit')
  @ApiOperation({ summary: 'Update a designation' })
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateDesignationDto,
  ) {
    return this.designationsService.update(user, id, dto);
  }

  @Delete(':id')
  @RequirePermissions('designations:delete')
  @ApiOperation({ summary: 'Delete a designation' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.designationsService.remove(user, id);
  }
}
