import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { ResourceAllocation } from './models/resource-allocation.model';
import { Employee } from '../employees/models/employee.model';
import { Project } from '../projects/models/project.model';
import { LeaveRequest } from '../leave-management/models/leave-request.model';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class ResourcePlanningService {
  constructor(
    @InjectModel(ResourceAllocation) private readonly allocationModel: typeof ResourceAllocation,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(LeaveRequest) private readonly leaveModel: typeof LeaveRequest,
  ) {}

  listAllocations(user: RequestUser, projectId?: string) {
    const where: Record<string, unknown> = { organizationId: user.organizationId };
    if (projectId) where.projectId = projectId;
    return this.allocationModel.findAll({
      where,
      include: [
        { model: Employee, attributes: ['id', 'firstName', 'lastName', 'email', 'employmentStatus'] },
        { model: Project, attributes: ['id', 'name', 'projectKey', 'status'] },
      ],
      order: [['startDate', 'ASC']],
    });
  }

  async createAllocation(user: RequestUser, dto: Record<string, any>) {
    if (!dto.employeeId || !dto.projectId || !dto.startDate || !dto.endDate) {
      throw new BadRequestException('employeeId, projectId, startDate, and endDate are required');
    }
    if (dto.startDate > dto.endDate) {
      throw new BadRequestException('startDate must be on or before endDate');
    }
    const percent = Math.min(200, Math.max(5, Number(dto.allocationPercent ?? 50)));
    const overlapping = await this.allocationModel.findAll({
      where: {
        organizationId: user.organizationId,
        employeeId: dto.employeeId,
        startDate: { [Op.lte]: dto.endDate },
        endDate: { [Op.gte]: dto.startDate },
      },
    });
    const existingPercent = overlapping.reduce((s, a) => s + a.allocationPercent, 0);

    const allocation = await this.allocationModel.create({
      organizationId: user.organizationId,
      employeeId: dto.employeeId,
      projectId: dto.projectId,
      allocationPercent: percent,
      plannedHoursPerWeek: Number(dto.plannedHoursPerWeek ?? Math.round((40 * percent) / 100)),
      startDate: dto.startDate,
      endDate: dto.endDate,
      roleLabel: dto.roleLabel || null,
      notes: dto.notes || null,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as ResourceAllocation);

    return {
      allocation,
      projectedTotalAllocationPercent: existingPercent + percent,
      overallocatedWarning: existingPercent + percent > 100,
    };
  }

  async updateAllocation(user: RequestUser, id: string, dto: Record<string, any>) {
    const row = await this.allocationModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!row) throw new NotFoundException('Resource allocation not found');
    await row.update({
      allocationPercent: dto.allocationPercent !== undefined ? Number(dto.allocationPercent) : row.allocationPercent,
      plannedHoursPerWeek: dto.plannedHoursPerWeek !== undefined ? Number(dto.plannedHoursPerWeek) : row.plannedHoursPerWeek,
      startDate: dto.startDate ?? row.startDate,
      endDate: dto.endDate ?? row.endDate,
      roleLabel: dto.roleLabel !== undefined ? dto.roleLabel : row.roleLabel,
      notes: dto.notes !== undefined ? dto.notes : row.notes,
      updatedBy: user.userId,
    });
    return row;
  }

  async getCapacityOverview(user: RequestUser) {
    const today = new Date().toISOString().slice(0, 10);
    const [employees, allocations, leaves] = await Promise.all([
      this.employeeModel.findAll({
        where: { organizationId: user.organizationId, employmentStatus: 'active' },
        attributes: ['id', 'firstName', 'lastName', 'email', 'skills'],
      }),
      this.allocationModel.findAll({
        where: {
          organizationId: user.organizationId,
          startDate: { [Op.lte]: today },
          endDate: { [Op.gte]: today },
        },
        include: [{ model: Project, attributes: ['id', 'name', 'projectKey'] }],
      }),
      this.leaveModel.findAll({
        where: {
          organizationId: user.organizationId,
          status: 'approved',
          startDate: { [Op.lte]: today },
          endDate: { [Op.gte]: today },
        },
      }),
    ]);

    const onLeaveSet = new Set(leaves.map((l) => l.employeeId));
    const items = employees.map((emp) => {
      const empAllocs = allocations.filter((a) => a.employeeId === emp.id);
      const allocatedPercent = empAllocs.reduce((s, a) => s + a.allocationPercent, 0);
      const onLeaveToday = onLeaveSet.has(emp.id);
      const effectiveCapacity = onLeaveToday ? 0 : 100;
      const availablePercent = Math.max(0, effectiveCapacity - allocatedPercent);
      const status = onLeaveToday
        ? 'on_leave'
        : allocatedPercent > 100
          ? 'overallocated'
          : allocatedPercent >= 80
            ? 'fully_allocated'
            : 'available';

      return {
        employeeId: emp.id,
        name: `${emp.firstName} ${emp.lastName}`,
        email: emp.email,
        skills: emp.skills || [],
        onLeaveToday,
        allocatedPercent,
        availablePercent,
        status,
        projects: empAllocs.map((a) => ({
          projectId: a.projectId,
          projectName: a.project?.name,
          allocationPercent: a.allocationPercent,
        })),
      };
    });

    return {
      asOfDate: today,
      totalActiveEmployees: items.length,
      availableCount: items.filter((i) => i.status === 'available').length,
      fullyAllocatedCount: items.filter((i) => i.status === 'fully_allocated').length,
      overallocatedCount: items.filter((i) => i.status === 'overallocated').length,
      onLeaveCount: items.filter((i) => i.status === 'on_leave').length,
      employees: items,
    };
  }
}
