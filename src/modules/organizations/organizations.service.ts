import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Organization } from './models/organization.model';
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

  async getCurrent(organizationId: string) {
    const org = await this.organizationModel.findByPk(organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }
    return org;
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
    const org = await this.getCurrent(actor.organizationId);
    await org.update({
      ...dto,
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

    return org;
  }

  async uploadLogo(actor: AuthenticatedUser, file: Express.Multer.File) {
    const org = await this.getCurrent(actor.organizationId);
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

    return { logoUrl: saved.url, organization: org };
  }
}
