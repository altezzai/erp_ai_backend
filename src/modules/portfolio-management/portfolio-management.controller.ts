import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { PortfolioManagementService } from './portfolio-management.service';

@ApiTags('Enterprise Portfolios')
@ApiBearerAuth()
@Controller('portfolios')
export class PortfolioManagementController {
  constructor(private readonly service: PortfolioManagementService) {}

  @Get()
  @RequirePermissions('portfolio.view')
  list(@CurrentUser() user: RequestUser) {
    return this.service.list(user);
  }

  @Post()
  @RequirePermissions('portfolio.manage')
  create(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.create(user, dto);
  }

  @Get(':id')
  @RequirePermissions('portfolio.view')
  getById(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getById(user, id);
  }

  @Get(':id/analytics')
  @RequirePermissions('portfolio.view')
  getAnalytics(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getAnalytics(user, id);
  }

  @Post(':id/projects')
  @RequirePermissions('portfolio.manage')
  addProject(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: { projectId: string }) {
    return this.service.addProject(user, id, dto.projectId);
  }

  @Post('objectives')
  @RequirePermissions('portfolio.manage')
  createObjective(@CurrentUser() user: RequestUser, @Body() dto: Record<string, any>) {
    return this.service.createObjective(user, dto);
  }

  @Post(':id/risks')
  @RequirePermissions('portfolio.manage')
  createRisk(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: Record<string, any>) {
    return this.service.createRisk(user, id, dto);
  }
}
