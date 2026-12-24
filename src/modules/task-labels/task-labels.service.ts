import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { TaskLabel } from './models/task-label.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class TaskLabelsService {
  constructor(@InjectModel(TaskLabel) private readonly labelModel: typeof TaskLabel) {}

  findAll(organizationId: string) {
    return this.labelModel.findAll({
      where: { organizationId },
      order: [['name', 'ASC']],
    });
  }

  async create(actor: AuthenticatedUser, dto: { name: string; color?: string }) {
    const name = dto.name.trim();
    const exists = await this.labelModel.findOne({
      where: { organizationId: actor.organizationId, name },
    });
    if (exists) throw new ConflictException(`Label "${name}" already exists`);
    return this.labelModel.create({
      organizationId: actor.organizationId,
      name,
      color: dto.color ?? '#635BDB',
      createdBy: actor.userId,
    } as TaskLabel);
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const label = await this.labelModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!label) throw new NotFoundException('Label not found');
    await label.destroy();
    return { deleted: true };
  }
}
