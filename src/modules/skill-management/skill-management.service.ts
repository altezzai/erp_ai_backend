import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { EmployeeSkill, Skill } from './models/skill.model';
import { Employee } from '../employees/models/employee.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

const LEVEL_RANK = { beginner: 1, intermediate: 2, advanced: 3, expert: 4 };

@Injectable()
export class SkillManagementService {
  constructor(
    @InjectModel(Skill) private readonly skillModel: typeof Skill,
    @InjectModel(EmployeeSkill) private readonly empSkillModel: typeof EmployeeSkill,
  ) {}

  findCatalog(organizationId: string) {
    return this.skillModel.findAll({ where: { organizationId }, order: [['category', 'ASC'], ['name', 'ASC']] });
  }

  createSkill(actor: AuthenticatedUser, dto: { name: string; category?: string }) {
    return this.skillModel.create({
      organizationId: actor.organizationId,
      name: dto.name.trim(),
      category: dto.category?.trim() || 'Technical',
    } as Skill);
  }

  findEmployeeSkills(organizationId: string, employeeId?: string) {
    const where: Record<string, unknown> = { organizationId };
    if (employeeId) where.employeeId = employeeId;
    return this.empSkillModel.findAll({
      where,
      include: [
        { model: Skill },
        { model: Employee, attributes: ['id', 'firstName', 'lastName', 'employeeCode', 'profilePhotoUrl'] },
      ],
    });
  }

  async assignSkill(
    actor: AuthenticatedUser,
    dto: { employeeId: string; skillId: string; level: 'beginner' | 'intermediate' | 'advanced' | 'expert'; notes?: string },
  ) {
    const [row, created] = await this.empSkillModel.findOrCreate({
      where: { employeeId: dto.employeeId, skillId: dto.skillId },
      defaults: {
        organizationId: actor.organizationId,
        employeeId: dto.employeeId,
        skillId: dto.skillId,
        level: dto.level,
        notes: dto.notes ?? null,
      } as EmployeeSkill,
    });
    if (!created) {
      await row.update({ level: dto.level, notes: dto.notes ?? row.notes });
    }
    return row;
  }

  async verifySkill(actor: AuthenticatedUser, id: string) {
    const row = await this.empSkillModel.findOne({ where: { id, organizationId: actor.organizationId } });
    if (!row) throw new NotFoundException('Employee skill record not found');
    await row.update({ isVerified: true, verifiedBy: actor.userId });
    return row;
  }

  async analyzeGap(
    organizationId: string,
    requirements: Array<{ skillId: string; requiredLevel: 'beginner' | 'intermediate' | 'advanced' | 'expert' }>,
  ) {
    const allEmpSkills = await this.findEmployeeSkills(organizationId);
    const catalog = await this.findCatalog(organizationId);
    const skillMap = new Map(catalog.map((s) => [s.id, s]));

    return requirements.map((req) => {
      const skill = skillMap.get(req.skillId);
      const minRank = LEVEL_RANK[req.requiredLevel];
      const qualified = allEmpSkills.filter(
        (es) => es.skillId === req.skillId && LEVEL_RANK[es.level] >= minRank,
      );
      return {
        skillId: req.skillId,
        skillName: skill?.name ?? 'Unknown',
        requiredLevel: req.requiredLevel,
        qualifiedCount: qualified.length,
        hasGap: qualified.length === 0,
        qualifiedEmployees: qualified.map((q) => ({
          employeeId: q.employeeId,
          name: q.employee ? `${q.employee.firstName} ${q.employee.lastName}` : '',
          level: q.level,
          isVerified: q.isVerified,
        })),
      };
    });
  }
}
