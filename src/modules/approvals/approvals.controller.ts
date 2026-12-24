import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ApprovalsService } from './approvals.service';

@ApiTags('Work Approval Center')
@ApiBearerAuth()
@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly service: ApprovalsService) {}

  @Get('inbox')
  @ApiOperation({ summary: 'Get centralized pending approvals across Leave, Attendance, Timesheets, and Reports' })
  inbox(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getInbox(user);
  }
}
