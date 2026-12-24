import { ConflictException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { TaskType } from './models/task-type.model';
import { TaskStatus, StatusCategory } from './models/task-status.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class TaskTypesService {
  constructor(
    @InjectModel(TaskType) private readonly taskTypeModel: typeof TaskType,
    @InjectModel(TaskStatus) private readonly taskStatusModel: typeof TaskStatus,
  ) {}

  findAllTypes(organizationId: string) {
    return this.taskTypeModel.findAll({
      where: { organizationId },
      order: [
        ['isSubtaskType', 'ASC'],
        ['name', 'ASC'],
      ],
    });
  }

  async createType(
    actor: AuthenticatedUser,
    dto: { name: string; icon?: string; color?: string; isSubtaskType?: boolean },
  ) {
    const slug = dto.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_');
    const exists = await this.taskTypeModel.findOne({
      where: { organizationId: actor.organizationId, slug },
    });
    if (exists) throw new ConflictException(`Task type "${dto.name}" already exists`);
    return this.taskTypeModel.create({
      organizationId: actor.organizationId,
      name: dto.name.trim(),
      slug,
      icon: dto.icon ?? 'check-square',
      color: dto.color ?? '#3985E8',
      isSubtaskType: dto.isSubtaskType ?? false,
      isSystem: false,
    } as TaskType);
  }

  findAllStatuses(organizationId: string) {
    return this.taskStatusModel.findAll({
      where: { organizationId },
      order: [['sortOrder', 'ASC']],
    });
  }

  async createStatus(
    actor: AuthenticatedUser,
    dto: { name: string; category: StatusCategory; color?: string; sortOrder?: number; isClosed?: boolean },
  ) {
    const slug = dto.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_');
    const exists = await this.taskStatusModel.findOne({
      where: { organizationId: actor.organizationId, slug },
    });
    if (exists) throw new ConflictException(`Task status "${dto.name}" already exists`);
    return this.taskStatusModel.create({
      organizationId: actor.organizationId,
      name: dto.name.trim(),
      slug,
      category: dto.category,
      color: dto.color ?? '#788096',
      sortOrder: dto.sortOrder ?? 99,
      isDefault: false,
      isClosed: dto.isClosed ?? dto.category === 'done',
    } as TaskStatus);
  }
}
