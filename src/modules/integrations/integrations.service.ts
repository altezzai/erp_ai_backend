import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import * as crypto from 'crypto';
import {
  DevTaskLink,
  IntegrationSyncLog,
  IntegrationWebhookEvent,
  OrganizationIntegration,
} from './models/integration.model';
import { Task } from '../tasks/models/task.model';
import { AuditGovernanceService } from '../audit-governance/audit-governance.service';
import { RequestUser } from '../../common/interfaces/request-user.interface';

export const INTEGRATION_PROVIDERS = [
  { provider: 'github', category: 'developer_tools', displayName: 'GitHub', description: 'Link branches, commits, and pull requests to ERP tasks' },
  { provider: 'gitlab', category: 'developer_tools', displayName: 'GitLab', description: 'Connect merge requests and CI pipelines to projects' },
  { provider: 'bitbucket', category: 'developer_tools', displayName: 'Bitbucket', description: 'Track repository branches and pull requests' },
  { provider: 'slack', category: 'communication', displayName: 'Slack', description: 'Deliver task, sprint, approval, and alert notifications' },
  { provider: 'microsoft_teams', category: 'communication', displayName: 'Microsoft Teams', description: 'Team channels notifications and project summaries' },
  { provider: 'google_calendar', category: 'calendar', displayName: 'Google Calendar', description: 'Sync milestones, deadlines, meetings, and approved leave' },
  { provider: 'outlook_calendar', category: 'calendar', displayName: 'Microsoft Outlook Calendar', description: 'Two-way calendar sync for schedules and sprints' },
  { provider: 'smtp', category: 'email', displayName: 'SMTP / Custom Email', description: 'Send transactional notifications, invoices, and scheduled reports' },
  { provider: 'google_drive', category: 'storage', displayName: 'Google Drive', description: 'Link external cloud folders and documents' },
  { provider: 'stripe', category: 'payment', displayName: 'Stripe Payments', description: 'Verified webhook payment recording for customer invoices' },
  { provider: 'docusign', category: 'esignature', displayName: 'DocuSign', description: 'External electronic signature workflow for contracts' },
];

function encryptSecret(plaintext: string): string {
  const key = crypto
    .createHash('sha256')
    .update(process.env.INTEGRATION_ENCRYPTION_KEY || process.env.JWT_ACCESS_SECRET || 'dev-local-key-change-me')
    .digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

@Injectable()
export class IntegrationsService {
  constructor(
    @InjectModel(OrganizationIntegration) private readonly integrationModel: typeof OrganizationIntegration,
    @InjectModel(IntegrationSyncLog) private readonly syncLogModel: typeof IntegrationSyncLog,
    @InjectModel(IntegrationWebhookEvent) private readonly webhookModel: typeof IntegrationWebhookEvent,
    @InjectModel(DevTaskLink) private readonly devLinkModel: typeof DevTaskLink,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    private readonly auditService: AuditGovernanceService,
  ) {}

  getProviders() {
    return INTEGRATION_PROVIDERS;
  }

  async listConnected(user: RequestUser) {
    const rows = await this.integrationModel.findAll({
      where: { organizationId: user.organizationId },
      order: [['updatedAt', 'DESC']],
    });
    // Never expose encryptedCredentials or webhookSecretHash in API responses.
    return rows.map((r) => ({
      id: r.id,
      provider: r.provider,
      category: r.category,
      displayName: r.displayName,
      status: r.status,
      config: r.config,
      lastSyncedAt: r.lastSyncedAt,
      lastError: r.lastError,
      updatedAt: r.updatedAt,
    }));
  }

  async connect(
    user: RequestUser,
    provider: string,
    dto: { config?: Record<string, unknown>; credentials?: Record<string, unknown>; webhookSecret?: string },
  ) {
    const meta = INTEGRATION_PROVIDERS.find((p) => p.provider === provider);
    if (!meta) throw new BadRequestException(`Unsupported integration provider: ${provider}`);

    const encryptedCredentials = dto.credentials ? encryptSecret(JSON.stringify(dto.credentials)) : null;
    const webhookSecretHash = dto.webhookSecret
      ? crypto.createHash('sha256').update(dto.webhookSecret).digest('hex')
      : null;

    const [integration] = await this.integrationModel.findOrCreate({
      where: { organizationId: user.organizationId, provider },
      defaults: {
        organizationId: user.organizationId,
        provider,
        category: meta.category,
        displayName: meta.displayName,
        status: 'connected',
        config: dto.config || {},
        encryptedCredentials,
        webhookSecretHash,
        lastSyncedAt: new Date(),
        createdBy: user.userId,
        updatedBy: user.userId,
      } as unknown as OrganizationIntegration,
    });

    await integration.update({
      status: 'connected',
      config: dto.config ?? integration.config,
      encryptedCredentials: encryptedCredentials ?? integration.encryptedCredentials,
      webhookSecretHash: webhookSecretHash ?? integration.webhookSecretHash,
      lastSyncedAt: new Date(),
      lastError: null,
      updatedBy: user.userId,
    });

    await this.syncLogModel.create({
      organizationId: user.organizationId,
      integrationId: integration.id,
      status: 'success',
      summary: `Connected ${meta.displayName}`,
      itemsProcessed: 0,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as IntegrationSyncLog);

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'integration.connected',
      entityType: 'organization_integration',
      entityId: integration.id,
      summary: `Connected integration ${meta.displayName}`,
    });

    return {
      id: integration.id,
      provider: integration.provider,
      displayName: integration.displayName,
      status: integration.status,
      lastSyncedAt: integration.lastSyncedAt,
    };
  }

  async disconnect(user: RequestUser, id: string) {
    const integration = await this.integrationModel.findOne({
      where: { id, organizationId: user.organizationId },
    });
    if (!integration) throw new NotFoundException('Integration not found');
    await integration.update({
      status: 'disconnected',
      encryptedCredentials: null,
      webhookSecretHash: null,
      updatedBy: user.userId,
    });
    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'integration.disconnected',
      entityType: 'organization_integration',
      entityId: integration.id,
      summary: `Disconnected integration ${integration.displayName} and revoked stored credentials`,
    });
    return { disconnected: true, id: integration.id };
  }

  async getSyncHistory(user: RequestUser, id: string) {
    return this.syncLogModel.findAll({
      where: { organizationId: user.organizationId, integrationId: id },
      order: [['createdAt', 'DESC']],
      limit: 50,
    });
  }

  verifyWebhookSignature(rawPayload: string, providedSignature: string, secret: string): boolean {
    if (!providedSignature || !secret) return false;
    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');
    const a = Buffer.from(providedSignature);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  async ingestDeveloperWebhook(params: {
    organizationId: string;
    provider: 'github' | 'gitlab' | 'bitbucket';
    externalEventId: string;
    eventType: string;
    signature: string;
    secret: string;
    rawPayload: string;
    payload: { repository: string; ref: string; title?: string; url?: string; linkType?: 'branch' | 'commit' | 'pull_request' | 'deployment'; status?: string };
  }) {
    if (!this.verifyWebhookSignature(params.rawPayload, params.signature, params.secret)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const existing = await this.webhookModel.findOne({
      where: {
        organizationId: params.organizationId,
        provider: params.provider,
        externalEventId: params.externalEventId,
      },
    });
    if (existing) {
      return { duplicate: true, eventId: existing.id };
    }

    const event = await this.webhookModel.create({
      organizationId: params.organizationId,
      provider: params.provider,
      externalEventId: params.externalEventId,
      eventType: params.eventType,
      payload: params.payload as unknown as Record<string, unknown>,
      processedAt: new Date(),
    } as unknown as IntegrationWebhookEvent);

    // Match task keys like ALT-105 in branch name or PR title
    const searchStr = `${params.payload.ref || ''} ${params.payload.title || ''}`;
    const match = searchStr.match(/\b([A-Z]{2,10}-\d+)\b/);
    let linkedTask: DevTaskLink | null = null;
    if (match) {
      const taskKey = match[1];
      const task = await this.taskModel.findOne({
        where: { organizationId: params.organizationId, taskKey },
      });
      if (task) {
        linkedTask = await this.devLinkModel.create({
          organizationId: params.organizationId,
          projectId: task.projectId,
          taskId: task.id,
          provider: params.provider,
          linkType: params.payload.linkType || 'pull_request',
          repository: params.payload.repository,
          externalRef: params.payload.ref,
          title: params.payload.title || params.payload.ref,
          url: params.payload.url || null,
          status: params.payload.status || 'open',
        } as unknown as DevTaskLink);
      }
    }

    return { duplicate: false, eventId: event.id, linkedTask };
  }

  listTaskDevLinks(user: RequestUser, taskId: string) {
    return this.devLinkModel.findAll({
      where: { organizationId: user.organizationId, taskId },
      order: [['createdAt', 'DESC']],
    });
  }
}
