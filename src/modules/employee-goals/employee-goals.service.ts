import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { EmployeeGoal } from './models/employee-goal.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class EmployeeGoalsService {
  constructor(@InjectModel(EmployeeGoal) private readonly goalModel: typeof EmployeeGoal) {}

  computeProgress(currentValue: number, targetValue: number): number {
    if (targetValue <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((currentValue / targetValue) * 100)));
  }

  findAll(actor: AuthenticatedUser, query: { employeeId?: string; departmentId?: string; status?: string }) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.departmentId) where.departmentId = query.departmentId;
    if (query.status) where.status = query.status;

    return this.goalModel.findAll({
      where,
      include: [
        { model: Employee, attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'] },
        { model: Department, attributes: ['id', 'name', 'code'] },
      ],
      order: [['dueDate', 'ASC']],
    });
  }

  async create(
    actor: AuthenticatedUser,
    dto: {
      title: string;
      description?: string;
      employeeId?: string | null;
      departmentId?: string | null;
      projectId?: string | null;
      goalType?: 'individual' | 'team' | 'department' | 'project' | 'development';
      priority?: 'low' | 'medium' | 'high' | 'critical';
      measurementMethod?: 'numeric' | 'percentage' | 'qualitative';
      targetValue?: number;
      currentValue?: number;
      startDate?: string;
      dueDate?: string;
    },
  ) {
    const target = dto.targetValue ?? 100;
    const current = dto.currentValue ?? 0;
    const progressPercent = this.computeProgress(current, target);

    return this.goalModel.create({
      organizationId: actor.organizationId,
      employeeId: dto.employeeId ?? null,
      departmentId: dto.departmentId ?? null,
      projectId: dto.projectId ?? null,
      goalType: dto.goalType ?? 'individual',
      title: dto.title.trim(),
      description: dto.description ?? null,
      priority: dto.priority ?? 'medium',
      measurementMethod: dto.measurementMethod ?? 'numeric',
      targetValue: target,
      currentValue: current,
      progressPercent,
      startDate: dto.startDate ?? null,
      dueDate: dto.dueDate ?? null,
      status: progressPercent >= 100 ? 'completed' : progressPercent > 0 ? 'in_progress' : 'not_started',
      ownerUserId: actor.userId,
      createdBy: actor.userId,
      updatedBy: actor.userId,
    } as EmployeeGoal);
  }

  async updateProgress(
    actor: AuthenticatedUser,
    id: string,
    dto: { currentValue: number; status?: 'not_started' | 'in_progress' | 'at_risk' | 'completed' | 'cancelled' },
  ) {
    const goal = await this.goalModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!goal) throw new NotFoundException('Goal not found');

    const progressPercent = this.computeProgress(dto.currentValue, goal.targetValue);
    const nextStatus =
      dto.status ?? (progressPercent >= 100 ? 'completed' : progressPercent > 0 ? 'in_progress' : 'not_started');

    await goal.update({
      currentValue: dto.currentValue,
      progressPercent,
      status: nextStatus,
      updatedBy: actor.userId,
    });
    return goal;
  }

  async remove(actor: AuthenticatedUser, id: string) {
    const goal = await this.goalModel.findOne({ where: { id, organizationId: actor.organizationId } });
    if (!goal) throw new NotFoundException('Goal not found');
    await goal.destroy();
    return { deleted: true };
  }
}
