import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Organization } from '../organizations/models/organization.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

@Injectable()
export class SettingsService {
  constructor(
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  async getWorkspaceSettings(organizationId: string) {
    const org = await this.organizationModel.findByPk(organizationId);
    if (!org) throw new NotFoundException('Organization not found');
    return {
      organizationId: org.id,
      timezone: org.timezone,
      currency: org.currency,
      workingDays: org.workingDays,
      workingHours: org.workingHours,
      settings: org.settings,
    };
  }

  async updateWorkspaceSettings(actor: AuthenticatedUser, patch: Record<string, unknown>) {
    const org = await this.organizationModel.findByPk(actor.organizationId);
    if (!org) throw new NotFoundException('Organization not found');

    const merged = { ...(org.settings ?? {}), ...patch };
    await org.update({ settings: merged, updatedBy: actor.userId });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'settings',
      entityId: org.id,
      action: 'updated',
      summary: 'Updated workspace configuration settings',
    });

    return { settings: merged };
  }
}
