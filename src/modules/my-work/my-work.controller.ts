import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { MyWorkService } from './my-work.service';

@ApiTags('My Work')
@ApiBearerAuth()
@Controller('my-work')
export class MyWorkController {
  constructor(private readonly service: MyWorkService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get authenticated employee personal task summary and activity' })
  getSummary(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getSummary(user);
  }

  @Get('tasks')
  @ApiOperation({ summary: 'List tasks assigned to the authenticated employee' })
  getMyTasks(@CurrentUser() user: AuthenticatedUser, @Query('filter') filter?: string) {
    return this.service.getMyTasks(user, filter);
  }

  @Get('projects')
  @ApiOperation({ summary: 'List projects the authenticated employee belongs to' })
  getMyProjects(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getMyProjects(user);
  }
}
