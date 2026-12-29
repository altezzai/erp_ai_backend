import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Department } from './models/department.model';
import { Employee } from '../employees/models/employee.model';
import { Designation } from '../designations/models/designation.model';
import { Team } from '../teams/models/team.model';
import {
  CreateDepartmentDto,
  DepartmentEmployeeActionDto,
  UpdateDepartmentDto,
} from './dto/department.dto';
import { buildPaginatedResult, normalizePagination, PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { ActivityLogsService } from '../activity-logs/activity-logs.service';

export interface DepartmentTreeNode {
  id: string;
  name: string;
  code: string;
  status: string;
  parentDepartmentId: string | null;
  headEmployee: { id: string; firstName: string; lastName: string; email: string } | null;
  employeeCount: number;
  children: DepartmentTreeNode[];
}

@Injectable()
export class DepartmentsService {
  constructor(
    @InjectModel(Department) private readonly departmentModel: typeof Department,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Team) private readonly teamModel: typeof Team,
    private readonly activityLogsService: ActivityLogsService,
  ) {}

  async findAll(
    organizationId: string,
    query: PaginationQueryDto & { status?: string; parentDepartmentId?: string },
  ) {
    const { page, limit } = normalizePagination(query, 10);
    const where: Record<string, unknown> = { organizationId };

    if (query.status) where.status = query.status;
    if (query.parentDepartmentId) where.parentDepartmentId = query.parentDepartmentId;
    if (query.search) {
      where[Op.or as unknown as string] = [
        { name: { [Op.like]: `%${query.search}%` } },
        { code: { [Op.like]: `%${query.search}%` } },
        { description: { [Op.like]: `%${query.search}%` } },
      ];
    }

    const allowedSort = ['name', 'code', 'status', 'createdAt'];
    const sortBy = allowedSort.includes(query.sortBy ?? '') ? query.sortBy! : 'createdAt';
    const sortOrder = (query.sortOrder ?? 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const { rows, count } = await this.departmentModel.findAndCountAll({
      where,
      include: [
        {
          model: Employee,
          as: 'headEmployee',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        },
        {
          model: Department,
          as: 'parentDepartment',
          attributes: ['id', 'name', 'code'],
        },
        {
          model: Employee,
          as: 'employees',
          attributes: ['id'],
        },
      ],
      order: [[sortBy, sortOrder]],
      limit,
      offset: (page - 1) * limit,
      distinct: true,
    });

    const items = rows.map((d) => {
      const json = d.toJSON() as unknown as Record<string, unknown>;
      return {
        ...json,
        employeeCount: d.employees?.length ?? 0,
      };
    });

    return buildPaginatedResult(items, count, page, limit);
  }

  async getHierarchy(organizationId: string): Promise<DepartmentTreeNode[]> {
    const all = await this.departmentModel.findAll({
      where: { organizationId },
      include: [
        {
          model: Employee,
          as: 'headEmployee',
          attributes: ['id', 'firstName', 'lastName', 'email'],
        },
        {
          model: Employee,
          as: 'employees',
          attributes: ['id'],
        },
      ],
      order: [['name', 'ASC']],
    });

    const nodeMap = new Map<string, DepartmentTreeNode>();
    for (const d of all) {
      nodeMap.set(d.id, {
        id: d.id,
        name: d.name,
        code: d.code,
        status: d.status,
        parentDepartmentId: d.parentDepartmentId,
        headEmployee: d.headEmployee
          ? {
              id: d.headEmployee.id,
              firstName: d.headEmployee.firstName,
              lastName: d.headEmployee.lastName,
              email: d.headEmployee.email,
            }
          : null,
        employeeCount: d.employees?.length ?? 0,
        children: [],
      });
    }

    const roots: DepartmentTreeNode[] = [];
    for (const node of nodeMap.values()) {
      if (node.parentDepartmentId && nodeMap.has(node.parentDepartmentId)) {
        nodeMap.get(node.parentDepartmentId)!.children.push(node);
      } else {
        roots.push(node);
      }
    }
    return roots;
  }

  async findOne(organizationId: string, id: string) {
    const dept = await this.departmentModel.findOne({
      where: { id, organizationId },
      include: [
        {
          model: Employee,
          as: 'headEmployee',
          attributes: ['id', 'firstName', 'lastName', 'email', 'profilePhotoUrl', 'employeeCode'],
        },
        {
          model: Department,
          as: 'parentDepartment',
          attributes: ['id', 'name', 'code'],
        },
        {
          model: Department,
          as: 'subDepartments',
          attributes: ['id', 'name', 'code', 'status'],
        },
        {
          model: Employee,
          as: 'employees',
          attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl', 'employmentStatus'],
          include: [{ model: Designation, attributes: ['id', 'name'] }],
        },
      ],
    });
    if (!dept) {
      throw new NotFoundException('Department not found');
    }
    return dept;
  }

  async create(actor: AuthenticatedUser, dto: CreateDepartmentDto) {
    const code = dto.code.toUpperCase().trim();
    const existing = await this.departmentModel.findOne({
      where: { organizationId: actor.organizationId, code },
      paranoid: false,
    });
    if (existing) {
      if (existing.deletedAt) {
        throw new ConflictException(
          'A deleted department with this code is currently in Trash. Restore it or permanently delete it from Trash first.',
        );
      }
      throw new ConflictException(`Department code "${code}" already exists`);
    }

    if (dto.parentDepartmentId) {
      const parent = await this.departmentModel.findOne({
        where: { id: dto.parentDepartmentId, organizationId: actor.organizationId },
      });
      if (!parent) {
        throw new NotFoundException('Parent department not found in this organization');
      }
    }

    if (dto.headEmployeeId) {
      const head = await this.employeeModel.findOne({
        where: { id: dto.headEmployeeId, organizationId: actor.organizationId },
      });
      if (!head) {
        throw new NotFoundException('Department head employee not found in this organization');
      }
    }

    const dept = await this.departmentModel.create({
      organizationId: actor.organizationId,
      name: dto.name.trim(),
      code,
      description: dto.description ?? null,
      parentDepartmentId: dto.parentDepartmentId ?? null,
      headEmployeeId: dto.headEmployeeId ?? null,
      status: 'active',
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as Department);

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'department',
      entityId: dept.id,
      action: 'created',
      summary: `Created department "${dept.name}" (${dept.code})`,
    });

    return this.findOne(actor.organizationId, dept.id);
  }

  async update(actor: AuthenticatedUser, id: string, dto: UpdateDepartmentDto) {
    const dept = await this.departmentModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!dept) {
      throw new NotFoundException('Department not found');
    }
    if (dto.parentDepartmentId && dto.parentDepartmentId === id) {
      throw new BadRequestException('A department cannot be its own parent');
    }
    if (dto.parentDepartmentId) {
      const parent = await this.departmentModel.findOne({
        where: { id: dto.parentDepartmentId, organizationId: actor.organizationId },
      });
      if (!parent) {
        throw new NotFoundException('Parent department not found');
      }
    }
    if (dto.headEmployeeId) {
      const head = await this.employeeModel.findOne({
        where: { id: dto.headEmployeeId, organizationId: actor.organizationId },
      });
      if (!head) {
        throw new NotFoundException('Department head employee not found');
      }
    }

    await dept.update({
      name: dto.name ? dto.name.trim() : dept.name,
      code: dto.code ? dto.code.toUpperCase().trim() : dept.code,
      description: dto.description !== undefined ? dto.description : dept.description,
      parentDepartmentId:
        dto.parentDepartmentId !== undefined ? dto.parentDepartmentId : dept.parentDepartmentId,
      headEmployeeId: dto.headEmployeeId !== undefined ? dto.headEmployeeId : dept.headEmployeeId,
      status: dto.status ?? dept.status,
      updatedBy: actor.userId,
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'department',
      entityId: dept.id,
      action: 'updated',
      summary: `Updated department "${dept.name}"`,
    });

    return this.findOne(actor.organizationId, dept.id);
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const dept = await this.departmentModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!dept) {
      throw new NotFoundException('Department not found');
    }

    const [empCount, subDeptCount, teamCount] = await Promise.all([
      this.employeeModel.count({ where: { organizationId: actor.organizationId, departmentId: id } }),
      this.departmentModel.count({ where: { organizationId: actor.organizationId, parentDepartmentId: id } }),
      this.teamModel.count({ where: { organizationId: actor.organizationId, departmentId: id } }),
    ]);

    if (empCount > 0 || subDeptCount > 0 || teamCount > 0) {
      throw new BadRequestException(
        `Cannot delete department "${dept.name}": it still has ${empCount} employee(s), ${subDeptCount} sub-department(s), and ${teamCount} team(s). Reassign them first.`,
      );
    }

    await dept.destroy();

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'department',
      entityId: dept.id,
      action: 'deleted',
      summary: `Deleted department "${dept.name}"`,
    });

    return { deleted: true };
  }

  async findTrash(organizationId: string) {
    return this.departmentModel.findAll({
      where: { organizationId, deletedAt: { [Op.ne]: null } },
      paranoid: false,
      attributes: ['id', 'name', 'code', 'description', 'status', 'deletedAt', 'createdAt'],
      order: [['deletedAt', 'DESC']],
    });
  }

  async restore(actor: AuthenticatedUser, id: string) {
    const dept = await this.departmentModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!dept) throw new NotFoundException('Department not found');
    if (!dept.deletedAt) {
      throw new BadRequestException('Department is not in Trash');
    }

    await dept.restore();

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'department',
      entityId: dept.id,
      action: 'restored',
      summary: `Restored department "${dept.name}" (${dept.code}) from Trash`,
    });

    return this.findOne(actor.organizationId, dept.id);
  }

  async permanentDelete(actor: AuthenticatedUser, id: string) {
    const dept = await this.departmentModel.findOne({
      where: { id, organizationId: actor.organizationId },
      paranoid: false,
    });
    if (!dept) throw new NotFoundException('Department not found');

    const sequelize = this.departmentModel.sequelize!;
    await sequelize.transaction(async (transaction) => {
      const replacements = { deptId: dept.id, orgId: actor.organizationId };
      await sequelize.query(
        'UPDATE departments SET parent_department_id = NULL WHERE organization_id = :orgId AND parent_department_id = :deptId',
        { replacements, transaction },
      );
      await sequelize.query(
        'UPDATE employees SET department_id = NULL WHERE organization_id = :orgId AND department_id = :deptId',
        { replacements, transaction },
      );
      await sequelize.query(
        'UPDATE teams SET department_id = NULL WHERE organization_id = :orgId AND department_id = :deptId',
        { replacements, transaction },
      );
      await sequelize.query(
        'UPDATE projects SET department_id = NULL WHERE organization_id = :orgId AND department_id = :deptId',
        { replacements, transaction },
      );
      await sequelize.query(
        'UPDATE employee_goals SET department_id = NULL WHERE department_id = :deptId',
        { replacements, transaction },
      );
      await dept.destroy({ force: true, transaction });
    });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'department',
      entityId: dept.id,
      action: 'permanently_deleted',
      summary: `Permanently deleted department "${dept.name}" (${dept.code})`,
    });

    return { permanentlyDeleted: true, id: dept.id };
  }

  async addEmployee(actor: AuthenticatedUser, departmentId: string, employeeId: string) {
    const dept = await this.departmentModel.findOne({
      where: { id: departmentId, organizationId: actor.organizationId },
    });
    if (!dept) throw new NotFoundException('Department not found');

    const emp = await this.employeeModel.findOne({
      where: { id: employeeId, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    await emp.update({ departmentId: dept.id, updatedBy: actor.userId });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'department',
      entityId: dept.id,
      action: 'employee_added',
      summary: `Added ${emp.firstName} ${emp.lastName} to department "${dept.name}"`,
    });

    return this.findOne(actor.organizationId, dept.id);
  }

  async removeEmployee(actor: AuthenticatedUser, departmentId: string, employeeId: string) {
    const dept = await this.departmentModel.findOne({
      where: { id: departmentId, organizationId: actor.organizationId },
    });
    if (!dept) throw new NotFoundException('Department not found');

    const emp = await this.employeeModel.findOne({
      where: { id: employeeId, organizationId: actor.organizationId, departmentId },
    });
    if (!emp) throw new NotFoundException('Employee not found in this department');

    await emp.update({ departmentId: null, updatedBy: actor.userId });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'department',
      entityId: dept.id,
      action: 'employee_removed',
      summary: `Removed ${emp.firstName} ${emp.lastName} from department "${dept.name}"`,
    });

    return { removed: true };
  }

  async transferEmployee(
    actor: AuthenticatedUser,
    departmentId: string,
    dto: DepartmentEmployeeActionDto,
  ) {
    if (!dto.targetDepartmentId) {
      throw new BadRequestException('targetDepartmentId is required');
    }
    const targetDept = await this.departmentModel.findOne({
      where: { id: dto.targetDepartmentId, organizationId: actor.organizationId },
    });
    if (!targetDept) throw new NotFoundException('Target department not found');

    const emp = await this.employeeModel.findOne({
      where: { id: dto.employeeId, organizationId: actor.organizationId, departmentId },
    });
    if (!emp) throw new NotFoundException('Employee not found in source department');

    await emp.update({ departmentId: targetDept.id, updatedBy: actor.userId });

    await this.activityLogsService.log({
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      entityType: 'department',
      entityId: targetDept.id,
      action: 'employee_transferred',
      summary: `Transferred ${emp.firstName} ${emp.lastName} to department "${targetDept.name}"`,
    });

    return { transferred: true, targetDepartmentId: targetDept.id };
  }
}
