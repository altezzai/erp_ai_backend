import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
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
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { TaskAttachmentsService } from './task-attachments.service';

@ApiTags('Task Attachments')
@ApiBearerAuth()
@Controller()
export class TaskAttachmentsController {
  constructor(private readonly service: TaskAttachmentsService) {}

  @Post('tasks/:taskId/attachments')
  @RequirePermissions('task.manage_attachments')
  @ApiOperation({ summary: 'Upload a private attachment to a task' })
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage() }))
  upload(
    @CurrentUser() user: AuthenticatedUser,
    @Param('taskId') taskId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('commentId') commentId?: string,
  ) {
    return this.service.uploadForTask(user, taskId, file, commentId);
  }

  @Get('tasks/:taskId/attachments')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'List task attachments metadata' })
  findForTask(@CurrentUser() user: AuthenticatedUser, @Param('taskId') taskId: string) {
    return this.service.findForTask(user, taskId);
  }

  @Get('attachments/:id/download')
  @RequirePermissions('task.view')
  @ApiOperation({ summary: 'Authenticated download/preview of a private attachment' })
  async download(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const { attachment, fullPath } = await this.service.getFileForDownload(user, id);
    res.setHeader('Content-Type', attachment.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${attachment.originalName}"`);
    res.sendFile(fullPath);
  }

  @Delete('attachments/:id')
  @RequirePermissions('task.manage_attachments')
  @ApiOperation({ summary: 'Delete an attachment' })
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.service.remove(user, id);
  }
}
