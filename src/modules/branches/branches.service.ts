import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Branch, BranchMember } from './models/branch.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Project } from '../projects/models/project.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class BranchesService {
  constructor(
    @InjectModel(Branch) private readonly branchModel: typeof Branch,
    @InjectModel(BranchMember) private readonly branchMemberModel: typeof BranchMember,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Department) private readonly departmentModel: typeof Department,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(AttendanceRecord) private readonly attendanceModel: typeof AttendanceRecord,
  ) {}

  async list(user: RequestUser) {
    const branches = await this.branchModel.findAll({
      where: { organizationId: user.organizationId },
      include: [{ model: Employee, as: 'manager', attributes: ['id', 'firstName', 'lastName', 'email'] }],
      order: [['name', 'ASC']],
    });
    const counts = await Promise.all(
      branches.map(async (b) => {
        const [employeeCount, departmentCount, projectCount] = await Promise.all([
          this.employeeModel.count({ where: { organizationId: user.organizationId, primaryBranchId: b.id } }),
          this.departmentModel.count({ where: { organizationId: user.organizationId, branchId: b.id } }),
          this.projectModel.count({ where: { organizationId: user.organizationId, branchId: b.id } }),
        ]);
        return { ...b.toJSON(), employeeCount, departmentCount, projectCount };
      }),
    );
    return counts;
  }

  async create(user: RequestUser, dto: Record<string, any>) {
    const code = String(dto.code || '').trim().toUpperCase();
    if (!dto.name || !code) throw new BadRequestException('Branch name and code are required');
    const existing = await this.branchModel.findOne({
      where: { organizationId: user.organizationId, code },
    });
    if (existing) throw new BadRequestException(`Branch code ${code} already exists`);

    return this.branchModel.create({
      organizationId: user.organizationId,
      name: String(dto.name).trim(),
      code,
      managerEmployeeId: dto.managerEmployeeId || null,
      email: dto.email || null,
      phone: dto.phone || null,
      address: dto.address || null,
      city: dto.city || null,
      country: dto.country || null,
      timezone: dto.timezone || 'UTC',
      workingHours: dto.workingHours || { start: '09:00', end: '18:00' },
      holidayCalendar: dto.holidayCalendar || [],
      settings: dto.settings || {},
      status: dto.status || 'active',
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as Branch);
  }

  async getById(user: RequestUser, id: string) {
    const branch = await this.branchModel.findOne({
      where: { id, organizationId: user.organizationId },
      include: [{ model: Employee, as: 'manager', attributes: ['id', 'firstName', 'lastName', 'email'] }],
    });
    if (!branch) throw new NotFoundException('Branch not found');
    await this.assertBranchAccess(user, branch.id);
    const members = await this.branchMemberModel.findAll({
      where: { organizationId: user.organizationId, branchId: branch.id },
      include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName', 'email', 'employmentStatus'] }],
    });
    return { ...branch.toJSON(), members };
  }

  async update(user: RequestUser, id: string, dto: Record<string, any>) {
    const branch = await this.branchModel.findOne({
      where: { id, organizationId: user.organizationId },
    });
    if (!branch) throw new NotFoundException('Branch not found');
    await branch.update({
      name: dto.name ?? branch.name,
      managerEmployeeId: dto.managerEmployeeId !== undefined ? dto.managerEmployeeId : branch.managerEmployeeId,
      email: dto.email !== undefined ? dto.email : branch.email,
      phone: dto.phone !== undefined ? dto.phone : branch.phone,
      address: dto.address !== undefined ? dto.address : branch.address,
      city: dto.city !== undefined ? dto.city : branch.city,
      country: dto.country !== undefined ? dto.country : branch.country,
      timezone: dto.timezone ?? branch.timezone,
      workingHours: dto.workingHours ?? branch.workingHours,
      holidayCalendar: dto.holidayCalendar ?? branch.holidayCalendar,
      settings: dto.settings ?? branch.settings,
      status: dto.status ?? branch.status,
      updatedBy: user.userId,
    });
    return branch;
  }

  async assignMember(
    user: RequestUser,
    branchId: string,
    dto: { employeeId: string; isPrimary?: boolean; accessLevel?: 'member' | 'manager' | 'viewer' },
  ) {
    const [branch, employee] = await Promise.all([
      this.branchModel.findOne({ where: { id: branchId, organizationId: user.organizationId } }),
      this.employeeModel.findOne({ where: { id: dto.employeeId, organizationId: user.organizationId } }),
    ]);
    if (!branch) throw new NotFoundException('Branch not found');
    if (!employee) throw new NotFoundException('Employee not found in organization');

    const [membership] = await this.branchMemberModel.findOrCreate({
      where: { organizationId: user.organizationId, branchId, employeeId: dto.employeeId },
      defaults: {
        organizationId: user.organizationId,
        branchId,
        employeeId: dto.employeeId,
        isPrimary: Boolean(dto.isPrimary),
        accessLevel: dto.accessLevel || 'member',
        createdBy: user.userId,
        updatedBy: user.userId,
      } as unknown as BranchMember,
    });

    await membership.update({
      isPrimary: dto.isPrimary !== undefined ? dto.isPrimary : membership.isPrimary,
      accessLevel: dto.accessLevel || membership.accessLevel,
      updatedBy: user.userId,
    });

    if (dto.isPrimary) {
      await employee.update({ primaryBranchId: branchId, updatedBy: user.userId });
    }
    return membership;
  }

  async assertBranchAccess(user: RequestUser, branchId: string) {
    if (user.isSuperAdmin || user.permissions.includes('branches.manage')) return;
    if (!user.employeeId) throw new ForbiddenException('Branch access denied');
    const emp = await this.employeeModel.findOne({
      where: { id: user.employeeId, organizationId: user.organizationId },
    });
    if (emp?.primaryBranchId === branchId) return;
    const member = await this.branchMemberModel.findOne({
      where: { organizationId: user.organizationId, branchId, employeeId: user.employeeId },
    });
    if (!member) {
      throw new ForbiddenException('You do not have access to this branch');
    }
  }

  async getAnalytics(user: RequestUser, branchId: string) {
    const branch = await this.branchModel.findOne({
      where: { id: branchId, organizationId: user.organizationId },
    });
    if (!branch) throw new NotFoundException('Branch not found');
    await this.assertBranchAccess(user, branchId);

    const employees = await this.employeeModel.findAll({
      where: { organizationId: user.organizationId, primaryBranchId: branchId },
      attributes: ['id', 'employmentStatus'],
    });
    const empIds = employees.map((e) => e.id);
    const today = new Date().toISOString().slice(0, 10);

    const [departments, projects, todayAttendance] = await Promise.all([
      this.departmentModel.count({ where: { organizationId: user.organizationId, branchId } }),
      this.projectModel.findAll({
        where: { organizationId: user.organizationId, branchId },
        attributes: ['id', 'status'],
      }),
      empIds.length > 0
        ? this.attendanceModel.count({
            where: {
              organizationId: user.organizationId,
              employeeId: empIds,
              attendanceDate: today,
              status: ['present', 'late', 'wfh'],
            },
          })
        : Promise.resolve(0),
    ]);

    return {
      branchId: branch.id,
      branchName: branch.name,
      totalEmployees: employees.length,
      activeEmployees: employees.filter((e) => e.employmentStatus === 'active').length,
      departments,
      totalProjects: projects.length,
      activeProjects: projects.filter((p) => p.status === 'in_progress').length,
      presentToday: todayAttendance,
      attendanceRateToday: employees.length > 0 ? Math.round((todayAttendance / employees.length) * 100) : 0,
    };
  }
}
