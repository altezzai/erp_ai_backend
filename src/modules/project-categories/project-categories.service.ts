import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { ProjectCategory } from './models/project-category.model';
import { Project } from '../projects/models/project.model';
import { CreateProjectCategoryDto, UpdateProjectCategoryDto } from './dto/project-category.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class ProjectCategoriesService {
  constructor(
    @InjectModel(ProjectCategory) private readonly categoryModel: typeof ProjectCategory,
    @InjectModel(Project) private readonly projectModel: typeof Project,
  ) {}

  findAll(organizationId: string) {
    return this.categoryModel.findAll({
      where: { organizationId },
      order: [['name', 'ASC']],
    });
  }

  async create(actor: AuthenticatedUser, dto: CreateProjectCategoryDto) {
    const code = dto.code.toUpperCase().trim();
    const exists = await this.categoryModel.findOne({
      where: { organizationId: actor.organizationId, code },
    });
    if (exists) {
      throw new ConflictException(`Category code "${code}" already exists`);
    }
    return this.categoryModel.create({
      organizationId: actor.organizationId,
      name: dto.name.trim(),
      code,
      description: dto.description ?? null,
      color: dto.color ?? '#635BDB',
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as ProjectCategory);
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateProjectCategoryDto) {
    const cat = await this.categoryModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!cat) throw new NotFoundException('Project category not found');
    await cat.update({ ...dto, updatedBy: actor.userId });
    return cat;
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const cat = await this.categoryModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!cat) throw new NotFoundException('Project category not found');

    const usageCount = await this.projectModel.count({
      where: { organizationId: actor.organizationId, categoryId: id },
    });
    if (usageCount > 0) {
      throw new BadRequestException(
        `Cannot delete category "${cat.name}" while ${usageCount} project(s) use it`,
      );
    }

    await cat.destroy();
    return { deleted: true };
  }
}
