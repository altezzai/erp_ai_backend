import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { BranchesService } from './branches.service';

@ApiTags('Branches')
@ApiBearerAuth()
@Controller('branches')
export class BranchesController {
  constructor(private readonly service: BranchesService) {}

  @Get()
  @RequirePermissions('branches.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(user);
  }

  @Post()
  @RequirePermissions('branches.manage')
  create(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.create(user, dto);
  }

  @Get(':id')
  @RequirePermissions('branches.view')
  getById(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getById(user, id);
  }

  @Patch(':id')
  @RequirePermissions('branches.manage')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.service.update(user, id, dto);
  }

  @Post(':id/members')
  @RequirePermissions('branches.manage')
  assignMember(
    @CurrentUser() user: RequestUser,
    @Param('id') id: string,
    @Body() dto: { employeeId: string; isPrimary?: boolean; accessLevel?: 'member' | 'manager' | 'viewer' },
  ) {
    return this.service.assignMember(user, id, dto);
  }

  @Get(':id/analytics')
  @RequirePermissions('branches.view')
  getAnalytics(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getAnalytics(user, id);
  }
}
