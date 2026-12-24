import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { CustomFieldDefinition, EnterpriseTemplate } from './models/enterprise-config.model';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class EnterpriseSettingsService {
  constructor(
    @InjectModel(CustomFieldDefinition) private readonly customFieldModel: typeof CustomFieldDefinition,
    @InjectModel(EnterpriseTemplate) private readonly templateModel: typeof EnterpriseTemplate,
  ) {}

  listCustomFields(user: RequestUser, entityType?: string) {
    const where: Record<string, unknown> = { organizationId: user.organizationId };
    if (entityType) where.entityType = entityType;
    return this.customFieldModel.findAll({ where, order: [['createdAt', 'DESC']] });
  }

  async createCustomField(user: RequestUser, dto: Record<string, any>) {
    if (!dto.entityType || !dto.fieldKey || !dto.label || !dto.fieldType) {
      throw new BadRequestException('entityType, fieldKey, label, and fieldType are required');
    }
    const key = String(dto.fieldKey).trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    return this.customFieldModel.create({
      organizationId: user.organizationId,
      entityType: dto.entityType,
      fieldKey: key,
      label: String(dto.label).trim(),
      fieldType: dto.fieldType,
      options: Array.isArray(dto.options) ? dto.options : null,
      isRequired: Boolean(dto.isRequired),
      isActive: true,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as CustomFieldDefinition);
  }

  async deleteCustomField(user: RequestUser, id: string) {
    const row = await this.customFieldModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!row) throw new NotFoundException('Custom field not found');
    await row.destroy();
    return { deleted: true };
  }

  listTemplates(user: RequestUser, templateType?: string) {
    const where: Record<string, unknown> = { organizationId: user.organizationId };
    if (templateType) where.templateType = templateType;
    return this.templateModel.findAll({ where, order: [['createdAt', 'DESC']] });
  }

  createTemplate(user: RequestUser, dto: Record<string, any>) {
    if (!dto.templateType || !dto.name) {
      throw new BadRequestException('templateType and name are required');
    }
    return this.templateModel.create({
      organizationId: user.organizationId,
      templateType: dto.templateType,
      name: String(dto.name).trim(),
      description: dto.description || null,
      payload: dto.payload || {},
      isActive: true,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as EnterpriseTemplate);
  }
}
