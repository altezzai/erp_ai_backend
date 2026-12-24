import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Designation } from './models/designation.model';
import { CreateDesignationDto, UpdateDesignationDto } from './dto/designation.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class DesignationsService {
  constructor(
    @InjectModel(Designation)
    private readonly designationModel: typeof Designation,
  ) {}

  async findAll(organizationId: string, search?: string) {
    const where: Record<string, unknown> = { organizationId };
    if (search) {
      where[Op.or as unknown as string] = [
        { name: { [Op.like]: `%${search}%` } },
        { code: { [Op.like]: `%${search}%` } },
      ];
    }
    return this.designationModel.findAll({
      where,
      order: [
        ['level', 'DESC'],
        ['name', 'ASC'],
      ],
    });
  }

  async create(actor: AuthenticatedUser, dto: CreateDesignationDto) {
    const code = dto.code.toUpperCase().trim();
    const exists = await this.designationModel.findOne({
      where: { organizationId: actor.organizationId, code },
    });
    if (exists) {
      throw new ConflictException(`Designation code "${code}" already exists`);
    }
    return this.designationModel.create({
      ...dto,
      code,
      organizationId: actor.organizationId,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as Designation);
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateDesignationDto) {
    const des = await this.designationModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!des) {
      throw new NotFoundException('Designation not found');
    }
    await des.update({
      ...dto,
      code: dto.code ? dto.code.toUpperCase().trim() : des.code,
      updatedBy: actor.userId,
    });
    return des;
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const des = await this.designationModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!des) {
      throw new NotFoundException('Designation not found');
    }
    await des.destroy();
    return { deleted: true };
  }
}
