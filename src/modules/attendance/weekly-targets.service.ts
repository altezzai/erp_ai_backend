import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { Employee } from '../employees/models/employee.model';
import {
  extractWeeklyTargetHours,
  Organization,
} from '../organizations/models/organization.model';
import {
  UpdateDefaultWeeklyTargetDto,
  UpsertWeeklyTargetOverrideDto,
} from './dto/attendance.dto';
import { AttendanceRecord } from './models/attendance-record.model';
import { WeeklyHourTarget } from './models/weekly-hour-target.model';

export type WeeklyTargetSource = 'employee_override' | 'week_override' | 'default';
export type WeeklyTargetStatus = 'achieved' | 'pending';

@Injectable()
export class WeeklyTargetsService {
  constructor(
    @InjectModel(WeeklyHourTarget) private readonly targetModel: typeof WeeklyHourTarget,
    @InjectModel(AttendanceRecord) private readonly recordModel: typeof AttendanceRecord,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Organization) private readonly orgModel: typeof Organization,
  ) {}

  normalizeToMonday(dateStr?: string): { weekStart: string; weekEnd: string } {
    const base = dateStr ? new Date(`${dateStr}T00:00:00.000Z`) : new Date();
    if (Number.isNaN(base.getTime())) {
      throw new BadRequestException('Invalid weekStart date; expected YYYY-MM-DD');
    }
    const utcDay = base.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
    const monday = new Date(
      Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + diffToMonday),
    );
    const sunday = new Date(
      Date.UTC(monday.getUTCFullYear(), monday.getUTCMonth(), monday.getUTCDate() + 6),
    );
    return {
      weekStart: monday.toISOString().slice(0, 10),
      weekEnd: sunday.toISOString().slice(0, 10),
    };
  }

  private computeProgress(workedMinutes: number, targetHours: number) {
    const workedHours = Number((workedMinutes / 60).toFixed(2));
    const remainingHours = Number(Math.max(0, targetHours - workedHours).toFixed(2));
    const extraHours = Number(Math.max(0, workedHours - targetHours).toFixed(2));
    const progressPercent =
      targetHours > 0 ? Math.min(100, Math.round((workedHours / targetHours) * 100)) : 100;
    const status: WeeklyTargetStatus = workedHours >= targetHours ? 'achieved' : 'pending';
    return { workedHours, remainingHours, extraHours, progressPercent, status };
  }

  async getWeeklyTargets(
    actor: AuthenticatedUser,
    query: {
      weekStart?: string;
      departmentId?: string;
      employeeId?: string;
      status?: 'achieved' | 'pending';
    },
  ) {
    const { weekStart, weekEnd } = this.normalizeToMonday(query.weekStart);

    const empWhere: Record<string, unknown> = {
      organizationId: actor.organizationId,
      employmentStatus: 'active',
    };
    if (query.departmentId) empWhere.departmentId = query.departmentId;
    if (query.employeeId) empWhere.id = query.employeeId;

    const [org, employees, overrides, records] = await Promise.all([
      this.orgModel.findByPk(actor.organizationId),
      this.employeeModel.findAll({
        where: empWhere,
        attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
        include: [
          { model: Department, attributes: ['id', 'name'] },
          { model: Designation, attributes: ['id', 'name'] },
        ],
        order: [['firstName', 'ASC']],
      }),
      this.targetModel.findAll({
        where: { organizationId: actor.organizationId, weekStartDate: weekStart },
      }),
      this.recordModel.findAll({
        where: {
          organizationId: actor.organizationId,
          attendanceDate: { [Op.between]: [weekStart, weekEnd] },
        },
        attributes: ['employeeId', 'workedMinutes'],
      }),
    ]);

    const defaultWeeklyTargetHours = extractWeeklyTargetHours(org?.settings);
    const orgWeekOverrideRow = overrides.find((o) => o.employeeId === null) ?? null;
    const empOverrideMap = new Map<string, WeeklyHourTarget>();
    for (const o of overrides) {
      if (o.employeeId) empOverrideMap.set(o.employeeId, o);
    }

    const minutesByEmployee = new Map<string, number>();
    for (const r of records) {
      minutesByEmployee.set(
        r.employeeId,
        (minutesByEmployee.get(r.employeeId) ?? 0) + Number(r.workedMinutes || 0),
      );
    }

    const allItems = employees.map((emp) => {
      const empOverride = empOverrideMap.get(emp.id) ?? null;
      let targetHours = defaultWeeklyTargetHours;
      let targetSource: WeeklyTargetSource = 'default';
      let overrideReason: string | null = null;
      let overrideId: string | null = null;

      if (empOverride) {
        targetHours = Number(empOverride.targetHours);
        targetSource = 'employee_override';
        overrideReason = empOverride.reason ?? null;
        overrideId = empOverride.id;
      } else if (orgWeekOverrideRow) {
        targetHours = Number(orgWeekOverrideRow.targetHours);
        targetSource = 'week_override';
        overrideReason = orgWeekOverrideRow.reason ?? null;
        overrideId = orgWeekOverrideRow.id;
      }

      const workedMinutes = minutesByEmployee.get(emp.id) ?? 0;
      const metrics = this.computeProgress(workedMinutes, targetHours);

      return {
        employee: {
          id: emp.id,
          employeeCode: emp.employeeCode,
          firstName: emp.firstName,
          lastName: emp.lastName,
          email: emp.email,
          profilePhotoUrl: emp.profilePhotoUrl,
          department: emp.department ? { id: emp.department.id, name: emp.department.name } : null,
          designation: emp.designation
            ? { id: emp.designation.id, name: emp.designation.name }
            : null,
        },
        targetHours,
        workedMinutes,
        ...metrics,
        targetSource,
        overrideReason,
        overrideId,
      };
    });

    const achievedCount = allItems.filter((i) => i.status === 'achieved').length;
    const pendingCount = allItems.length - achievedCount;
    const items = query.status ? allItems.filter((i) => i.status === query.status) : allItems;

    return {
      weekStart,
      weekEnd,
      defaultWeeklyTargetHours,
      orgWeekOverride: orgWeekOverrideRow
        ? {
            id: orgWeekOverrideRow.id,
            weekStartDate: orgWeekOverrideRow.weekStartDate,
            targetHours: Number(orgWeekOverrideRow.targetHours),
            reason: orgWeekOverrideRow.reason,
          }
        : null,
      summary: {
        totalEmployees: allItems.length,
        achievedCount,
        pendingCount,
      },
      items,
    };
  }

  async getMyWeeklyTarget(actor: AuthenticatedUser, weekStartInput?: string) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
      attributes: ['id'],
    });
    if (!emp) {
      throw new BadRequestException('Employee profile not linked to your account');
    }

    const { weekStart, weekEnd } = this.normalizeToMonday(weekStartInput);
    const [org, overrides, records] = await Promise.all([
      this.orgModel.findByPk(actor.organizationId),
      this.targetModel.findAll({
        where: {
          organizationId: actor.organizationId,
          weekStartDate: weekStart,
          employeeId: { [Op.or]: [emp.id, null] },
        },
      }),
      this.recordModel.findAll({
        where: {
          organizationId: actor.organizationId,
          employeeId: emp.id,
          attendanceDate: { [Op.between]: [weekStart, weekEnd] },
        },
        attributes: ['workedMinutes'],
      }),
    ]);

    const defaultWeeklyTargetHours = extractWeeklyTargetHours(org?.settings);
    const empOverride = overrides.find((o) => o.employeeId === emp.id) ?? null;
    const orgWeekOverride = overrides.find((o) => o.employeeId === null) ?? null;

    let targetHours = defaultWeeklyTargetHours;
    let targetSource: WeeklyTargetSource = 'default';
    let overrideReason: string | null = null;

    if (empOverride) {
      targetHours = Number(empOverride.targetHours);
      targetSource = 'employee_override';
      overrideReason = empOverride.reason ?? null;
    } else if (orgWeekOverride) {
      targetHours = Number(orgWeekOverride.targetHours);
      targetSource = 'week_override';
      overrideReason = orgWeekOverride.reason ?? null;
    }

    const workedMinutes = records.reduce((sum, r) => sum + Number(r.workedMinutes || 0), 0);
    const metrics = this.computeProgress(workedMinutes, targetHours);

    return {
      weekStart,
      weekEnd,
      targetHours,
      ...metrics,
      targetSource,
      overrideReason,
    };
  }

  async updateDefaultWeeklyTarget(actor: AuthenticatedUser, dto: UpdateDefaultWeeklyTargetDto) {
    const org = await this.orgModel.findByPk(actor.organizationId);
    if (!org) {
      throw new NotFoundException('Organization not found');
    }

    const mergedSettings: Record<string, unknown> = {
      ...(org.settings ?? {}),
      defaultWeeklyTargetHours: dto.defaultWeeklyTargetHours,
    };
    await org.update({ settings: mergedSettings, updatedBy: actor.userId });

    return {
      defaultWeeklyTargetHours: dto.defaultWeeklyTargetHours,
    };
  }

  async upsertOverride(actor: AuthenticatedUser, dto: UpsertWeeklyTargetOverrideDto) {
    const { weekStart } = this.normalizeToMonday(dto.weekStartDate);
    const employeeId = dto.employeeId ?? null;

    if (employeeId) {
      const emp = await this.employeeModel.findOne({
        where: { id: employeeId, organizationId: actor.organizationId },
      });
      if (!emp) {
        throw new NotFoundException('Employee not found in this organization');
      }
    }

    const existing = await this.targetModel.findOne({
      where: {
        organizationId: actor.organizationId,
        weekStartDate: weekStart,
        employeeId: employeeId === null ? { [Op.is]: null } : employeeId,
      },
    });

    if (existing) {
      await existing.update({
        targetHours: dto.targetHours,
        reason: dto.reason !== undefined ? dto.reason : existing.reason,
      });
      return existing;
    }

    return this.targetModel.create({
      organizationId: actor.organizationId,
      weekStartDate: weekStart,
      employeeId,
      targetHours: dto.targetHours,
      reason: dto.reason ?? null,
      createdBy: actor.userId,
    } as WeeklyHourTarget);
  }

  async deleteOverride(actor: AuthenticatedUser, id: string) {
    const existing = await this.targetModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!existing) {
      throw new NotFoundException('Weekly target override not found');
    }
    await existing.destroy();
    return { deleted: true, id };
  }
}
