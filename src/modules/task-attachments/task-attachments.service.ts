import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { TaskAttachment } from './models/task-attachment.model';
import { Task } from '../tasks/models/task.model';
import { User } from '../users/models/user.model';
import { ProjectsService } from '../projects/projects.service';
import { TaskHistoryService } from '../task-history/task-history.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

const ALLOWED_MIME_PREFIXES = [
  'image/',
  'application/pdf',
  'text/',
  'application/msword',
  'application/vnd.openxmlformats-officedocument',
  'application/zip',
];

@Injectable()
export class TaskAttachmentsService {
  private readonly privateDir: string;
  private readonly maxBytes: number;

  constructor(
    @InjectModel(TaskAttachment) private readonly attachmentModel: typeof TaskAttachment,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    private readonly configService: ConfigService,
    private readonly projectsService: ProjectsService,
    private readonly taskHistoryService: TaskHistoryService,
  ) {
    // Stored outside public /uploads so private files are never exposed without auth
    this.privateDir = path.resolve(
      process.cwd(),
      this.configService.get<string>('PRIVATE_UPLOAD_DIR', 'private_uploads'),
    );
    const maxMb = Number(this.configService.get<string>('MAX_FILE_SIZE_MB', '10'));
    this.maxBytes = maxMb * 1024 * 1024;
    if (!fs.existsSync(this.privateDir)) {
      fs.mkdirSync(this.privateDir, { recursive: true });
    }
  }

  async uploadForTask(
    actor: AuthenticatedUser,
    taskId: string,
    file: Express.Multer.File,
    commentId?: string,
  ) {
    if (!file) throw new BadRequestException('File is required');
    if (file.size > this.maxBytes) {
      throw new BadRequestException(`File exceeds maximum size of ${Math.round(this.maxBytes / (1024 * 1024))}MB`);
    }
    const allowed = ALLOWED_MIME_PREFIXES.some((p) => file.mimetype.startsWith(p));
    if (!allowed) {
      throw new BadRequestException(`Unsupported file type: ${file.mimetype}`);
    }

    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const storedName = `${randomUUID()}${safeExt}`;
    const storageKey = path.join(actor.organizationId, task.projectId, storedName);
    const fullPath = path.join(this.privateDir, storageKey);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, file.buffer);

    const record = await this.attachmentModel.create({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      commentId: commentId ?? null,
      originalName: file.originalname,
      storageKey,
      storageProvider: 'local',
      mimeType: file.mimetype,
      fileSize: file.size,
      uploadedBy: actor.userId,
    } as TaskAttachment);

    await this.taskHistoryService.record({
      organizationId: actor.organizationId,
      projectId: task.projectId,
      taskId: task.id,
      userId: actor.userId,
      actionType: 'attachment_uploaded',
      summary: `Uploaded "${file.originalname}" to ${task.taskKey}`,
    });

    return record;
  }

  async findForTask(actor: AuthenticatedUser, taskId: string) {
    const task = await this.taskModel.findOne({
      where: { id: taskId, organizationId: actor.organizationId },
    });
    if (!task) throw new NotFoundException('Task not found');
    await this.projectsService.verifyProjectAccess(actor, task.projectId);

    return this.attachmentModel.findAll({
      where: { organizationId: actor.organizationId, taskId },
      include: [{ model: User, as: 'uploader', attributes: ['id', 'firstName', 'lastName', 'email'] }],
      order: [['createdAt', 'DESC']],
    });
  }

  async getFileForDownload(actor: AuthenticatedUser, id: string) {
    const attachment = await this.attachmentModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    if (attachment.projectId) {
      await this.projectsService.verifyProjectAccess(actor, attachment.projectId);
    }

    const fullPath = path.join(this.privateDir, attachment.storageKey);
    if (!fs.existsSync(fullPath)) {
      throw new NotFoundException('Stored file no longer exists');
    }

    return { attachment, fullPath };
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const attachment = await this.attachmentModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    if (attachment.projectId) {
      await this.projectsService.verifyProjectAccess(actor, attachment.projectId);
    }

    await attachment.destroy();
    return { deleted: true };
  }
}
