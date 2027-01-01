import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import {
  extractOfficeGeofence,
  extractWeeklyTargetHours,
  Organization,
} from './models/organization.model';
import { CreateOrganizationDto, UpdateOrganizationDto } from './dto/organization.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';
import { UploadsService } from '../uploads/uploads.service';

@Injectable()
export class OrganizationsService {
  constructor(
    @InjectModel(Organization)
    private readonly organizationModel: typeof Organization,
    private readonly activityLogsService: ActivityLogsService,
    private readonly uploadsService: UploadsService,
  ) {}

  private formatOrganization(org: Organization) {
    const json = org.toJSON() as unknown as Record<string, unknown>;
    return {
      ...json,
      ...extractOfficeGeofence(org.settings),
      defaultWeeklyTargetHours: extractWeeklyTargetHours(org.settings),
    };
  }

  async getCurrent(organizationId: string) {
    const org = await this.organizationModel.findByPk(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }
    return this.formatOrganization(org);
  }

  async create(actor: AuthenticatedUser, dto: CreateOrganizationDto) {
    if (!actor.isSuperAdmin) {
      throw new ForbiddenException('Only Super Admin can create a new organization');
    }
    const code = dto.code.toUpperCase().trim();
    const exists = await this.organizationModel.findOne({ where: { code } });
    if (exists) {
      throw new ConflictException(`Organization code "${code}" already exists`);
    }

    const org = await this.organizationModel.create({
      ...dto,
      code,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as Organization);

    await this.activityLogsService.log({
      organizationId: org.id,
      actorUserId: actor.userId,
      entityType: 'organization',
      entityId: org.id,
      action: 'created',
      summary: `Created organization "${org.name}"`,
    });

    return org;
  }

  async updateCurrent(actor: AuthenticatedUser, dto: UpdateOrganizationDto) {
    const org = await this.organizationModel.findByPk(actor.organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const {
      officeGeofenceEnabled,
      officeLatitude,
      officeLongitude,
      officeRadiusMeters,
      officeLocationLabel,
      defaultWeeklyTargetHours,
      settings: incomingSettings,
      ...restDto
    } = dto;

    const mergedSettings: Record<string, unknown> = {
      ...(org.settings ?? {}),
      ...(incomingSettings ?? {}),
    };

    if (officeGeofenceEnabled !== undefined) {
      mergedSettings.officeGeofenceEnabled = officeGeofenceEnabled;
    }
    if (officeLatitude !== undefined) {
      mergedSettings.officeLatitude = officeLatitude;
    }
    if (officeLongitude !== undefined) {
      mergedSettings.officeLongitude = officeLongitude;
    }
    if (officeRadiusMeters !== undefined) {
      mergedSettings.officeRadiusMeters = officeRadiusMeters;
    }
    if (officeLocationLabel !== undefined) {
      mergedSettings.officeLocationLabel = officeLocationLabel;
    }
    if (defaultWeeklyTargetHours !== undefined) {
      mergedSettings.defaultWeeklyTargetHours = defaultWeeklyTargetHours;
    }

    await org.update({
      ...restDto,
      settings: mergedSettings,
      updatedBy: actor.userId,
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'organization',
      entityId: org.id,
      action: 'updated',
      summary: `Updated organization profile for "${org.name}"`,
    });

    return this.formatOrganization(org);
  }

  async uploadLogo(actor: AuthenticatedUser, file: Express.Multer.File) {
    const org = await this.organizationModel.findByPk(actor.organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }
    const saved = this.uploadsService.saveFile(file, actor.organizationId, 'logos', ['image/']);
    await org.update({ logoUrl: saved.url, updatedBy: actor.userId });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'organization',
      entityId: org.id,
      action: 'logo_updated',
      summary: `Updated organization logo`,
    });

    return { logoUrl: saved.url, organization: this.formatOrganization(org) };
  }

  async uploadSignature(actor: AuthenticatedUser, file: Express.Multer.File) {
    const org = await this.organizationModel.findByPk(actor.organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }
    const saved = this.uploadsService.saveFile(file, actor.organizationId, 'signatures', [
      'image/png',
      'image/jpeg',
      'image/webp',
    ]);
    await org.update({ signatureUrl: saved.url, updatedBy: actor.userId });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'organization',
      entityId: org.id,
      action: 'signature_updated',
      summary: 'Updated organization authorised signatory signature',
    });

    return { signatureUrl: saved.url, organization: this.formatOrganization(org) };
  }
}
