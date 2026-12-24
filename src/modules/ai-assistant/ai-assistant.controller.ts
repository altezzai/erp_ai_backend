import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { RequestUser } from '../../common/interfaces/request-user.interface';
import { AiAssistantService } from './ai-assistant.service';

@ApiTags('AI Assistant & Intelligence')
@ApiBearerAuth()
@Controller('ai')
export class AiAssistantController {
  constructor(private readonly service: AiAssistantService) {}

  @Post('chat')
  @RequirePermissions('ai.use')
  chat(@CurrentUser() user: RequestUser, @Body() dto: { prompt: string; conversationId?: string }) {
    return this.service.chat(user, dto);
  }

  @Get('conversations')
  @RequirePermissions('ai.use')
  listConversations(@CurrentUser() user: RequestUser) {
    return this.service.listConversations(user);
  }

  @Get('conversations/:id')
  @RequirePermissions('ai.use')
  getConversation(@CurrentUser() user: RequestUser, @Param('id') id: string) {
    return this.service.getConversation(user, id);
  }

  @Post('task-draft')
  @RequirePermissions('ai.use')
  draftTask(@CurrentUser() user: RequestUser, @Body() dto: { prompt: string; projectId?: string }) {
    return this.service.draftTaskFromNaturalLanguage(user, dto);
  }

  @Post('project-summary')
  @RequirePermissions('ai.use')
  projectSummary(@CurrentUser() user: RequestUser, @Body() dto: { projectId: string }) {
    return this.service.getProjectRiskIntelligence(user, dto.projectId);
  }

  @Post('document-summary')
  @RequirePermissions('ai.use')
  documentSummary(@CurrentUser() user: RequestUser, @Body() dto: { documentId: string }) {
    return this.service.summarizeDocument(user, dto.documentId);
  }

  @Get('usage')
  @RequirePermissions('ai.manage')
  usage(@CurrentUser() user: RequestUser) {
    return this.service.getUsageAndConfig(user);
  }
}
