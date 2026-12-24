import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { LeaveType } from './models/leave-type.model';
import { EmployeeLeaveBalance } from './models/employee-leave-balance.model';
import { LeaveRequest } from './models/leave-request.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { Employee } from '../employees/models/employee.model';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class LeaveManagementService {
  constructor(
    @InjectModel(LeaveType) private readonly leaveTypeModel: typeof LeaveType,
    @InjectModel(EmployeeLeaveBalance) private readonly balanceModel: typeof EmployeeLeaveBalance,
    @InjectModel(LeaveRequest) private readonly requestModel: typeof LeaveRequest,
    @InjectModel(AttendanceRecord) private readonly attendanceModel: typeof AttendanceRecord,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    private readonly sequelize: Sequelize,
    private readonly notificationsService: NotificationsService,
  ) {}

  findTypes(organizationId: string) {
    return this.leaveTypeModel.findAll({ where: { organizationId }, order: [['name', 'ASC']] });
  }

  private async ensureBalances(organizationId: string, employeeId: string, year: number) {
    const types = await this.leaveTypeModel.findAll({ where: { organizationId } });
    for (const lt of types) {
      await this.balanceModel.findOrCreate({
        where: { employeeId, leaveTypeId: lt.id, year },
        defaults: {
          organizationId,
          employeeId,
          leaveTypeId: lt.id,
          year,
          allocatedDays: lt.defaultDaysPerYear,
          usedDays: 0,
        } as EmployeeLeaveBalance,
      });
    }
    return this.balanceModel.findAll({
      where: { organizationId, employeeId, year },
      include: [{ model: LeaveType }],
    });
  }

  async getBalances(actor: AuthenticatedUser, employeeId?: string, year?: number) {
    const targetYear = year ?? new Date().getFullYear();
    let targetEmpId = employeeId;
    if (!targetEmpId) {
      const emp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
      });
      if (!emp) return [];
      targetEmpId = emp.id;
    }
    const rows = await this.ensureBalances(actor.organizationId, targetEmpId, targetYear);
    return rows.map((b) => ({
      ...(b.toJSON() as unknown as Record<string, unknown>),
      remainingDays: Math.max(0, Number((b.allocatedDays - b.usedDays).toFixed(1))),
    }));
  }

  async findRequests(actor: AuthenticatedUser, query: { status?: string; employeeId?: string }) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    const canApprove = actor.isSuperAdmin || actor.permissions.includes('leave.approve');
    if (!canApprove) {
      const emp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
      });
      if (!emp) return [];
      where.employeeId = emp.id;
    } else if (query.employeeId) {
      where.employeeId = query.employeeId;
    }
    if (query.status) where.status = query.status;

    return this.requestModel.findAll({
      where,
      include: [
        { model: LeaveType, attributes: ['id', 'name', 'code', 'color', 'isPaid'] },
        { model: Employee, attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'profilePhotoUrl'] },
      ],
      order: [['createdAt', 'DESC']],
      limit: 100,
    });
  }

  calculateLeaveDays(startDate: string, endDate: string, isHalfDay = false): number {
    if (startDate > endDate) {
      throw new BadRequestException('Leave start date must be on or before end date');
    }
    if (isHalfDay) return 0.5;
    const start = new Date(startDate);
    const end = new Date(endDate);
    return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  }

  async apply(
    actor: AuthenticatedUser,
    dto: { leaveTypeId: string; startDate: string; endDate: string; isHalfDay?: boolean; reason: string },
  ) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!emp) throw new BadRequestException('Employee profile required to apply for leave');

    const totalDays = this.calculateLeaveDays(dto.startDate, dto.endDate, dto.isHalfDay);
    const year = new Date(dto.startDate).getFullYear();
    const balances = await this.ensureBalances(actor.organizationId, emp.id, year);
    const bal = balances.find((b) => b.leaveTypeId === dto.leaveTypeId);
    if (!bal) throw new NotFoundException('Leave type not found');

    const remaining = bal.allocatedDays - bal.usedDays;
    if (remaining < totalDays) {
      throw new BadRequestException(
        `Insufficient leave balance (${remaining} day(s) remaining, requested ${totalDays})`,
      );
    }

    return this.requestModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      leaveTypeId: dto.leaveTypeId,
      startDate: dto.startDate,
      endDate: dto.endDate,
      isHalfDay: dto.isHalfDay ?? false,
      totalDays,
      reason: dto.reason.trim(),
      status: 'pending',
    } as LeaveRequest);
  }

  async cancel(actor: AuthenticatedUser, id: string) {
    const req = await this.requestModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!req) throw new NotFoundException('Leave request not found');
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (emp?.id !== req.employeeId && !actor.isSuperAdmin) {
      throw new ForbiddenException('You can only cancel your own leave requests');
    }
    if (req.status !== 'pending') {
      throw new BadRequestException('Only pending leave requests can be cancelled');
    }
    await req.update({ status: 'cancelled' });
    return req;
  }

  async review(
    actor: AuthenticatedUser,
    id: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string,
  ) {
    const req = await this.requestModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [{ model: Employee }, { model: LeaveType }],
    });
    if (!req) throw new NotFoundException('Leave request not found');
    if (req.status !== 'pending') {
      throw new BadRequestException('Leave request has already been processed');
    }

    await this.sequelize.transaction(async (transaction) => {
      if (decision === 'approved') {
        const year = new Date(req.startDate).getFullYear();
        const [bal] = await this.balanceModel.findOrCreate({
          where: { employeeId: req.employeeId, leaveTypeId: req.leaveTypeId, year },
          defaults: {
            organizationId: actor.organizationId,
            employeeId: req.employeeId,
            leaveTypeId: req.leaveTypeId,
            year,
            allocatedDays: req.leaveType?.defaultDaysPerYear ?? 12,
            usedDays: 0,
          } as EmployeeLeaveBalance,
          transaction,
        });
        await bal.update({ usedDays: bal.usedDays + req.totalDays }, { transaction });

        // Sync approved leave into attendance availability records
        const start = new Date(req.startDate);
        const end = new Date(req.endDate);
        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const dateStr = d.toISOString().slice(0, 10);
          await this.attendanceModel.findOrCreate({
            where: {
              organizationId: actor.organizationId,
              employeeId: req.employeeId,
              attendanceDate: dateStr,
            },
            defaults: {
              organizationId: actor.organizationId,
              employeeId: req.employeeId,
              attendanceDate: dateStr,
              status: 'on_leave',
              notes: `Approved ${req.leaveType?.name ?? 'Leave'}`,
            } as AttendanceRecord,
            transaction,
          });
        }
      }

      await req.update(
        {
          status: decision,
          reviewedBy: actor.userId,
          reviewedAt: new Date(),
          reviewNote: reviewNote ?? null,
        },
        { transaction },
      );
    });

    if (req.employee?.userId) {
      await this.notificationsService.create({
        organizationId: actor.organizationId,
        userId: req.employee.userId,
        title: `Leave request ${decision}`,
        message: `Your leave request (${req.startDate} to ${req.endDate}) was ${decision}.`,
        type: decision === 'approved' ? 'success' : 'warning',
        link: '/leave',
      });
    }

    return req;
  }
}
