import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { LeaveType } from './models/leave-type.model';
import { EmployeeLeaveBalance } from './models/employee-leave-balance.model';
import { LeaveRequest } from './models/leave-request.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { User } from '../users/models/user.model';
import { Role } from '../roles/models/role.model';
import { NotificationsService } from '../notifications/notifications.service';
import { MailService } from '../mail/mail.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import {
  AllocateLeaveBalancesDto,
  CreateLeaveTypeDto,
  UpdateLeaveBalanceDto,
  UpdateLeaveTypeDto,
} from './dto/leave-policy.dto';

@Injectable()
export class LeaveManagementService {
  private readonly logger = new Logger(LeaveManagementService.name);

  constructor(
    @InjectModel(LeaveType) private readonly leaveTypeModel: typeof LeaveType,
    @InjectModel(EmployeeLeaveBalance) private readonly balanceModel: typeof EmployeeLeaveBalance,
    @InjectModel(LeaveRequest) private readonly requestModel: typeof LeaveRequest,
    @InjectModel(AttendanceRecord) private readonly attendanceModel: typeof AttendanceRecord,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(User) private readonly userModel: typeof User,
    private readonly sequelize: Sequelize,
    private readonly notificationsService: NotificationsService,
    private readonly mailService: MailService,
    private readonly configService: ConfigService,
  ) {}

  private getFrontendBaseUrl(): string {
    const raw = this.configService.get<string>('FRONTEND_URL') ?? '';
    const primary = raw
      .split(',')
      .map((u) => u.trim())
      .find((u) => u.length > 0);
    return primary ? primary.replace(/\/+$/, '') : '';
  }

  findTypes(organizationId: string) {
    return this.leaveTypeModel.findAll({
      where: { organizationId },
      attributes: [
        'id',
        'name',
        'code',
        'description',
        'color',
        'defaultDaysPerYear',
        'isPaid',
        'requiresApproval',
        'carryForwardEnabled',
        'maxCarryForwardDays',
        'isActive',
        'createdAt',
        'updatedAt',
      ],
      order: [['name', 'ASC']],
    });
  }

  async createLeaveType(actor: AuthenticatedUser, dto: CreateLeaveTypeDto) {
    const code = dto.code.toUpperCase().trim();
    const existing = await this.leaveTypeModel.findOne({
      where: { organizationId: actor.organizationId, code },
    });
    if (existing) {
      throw new ConflictException(`Leave type code "${code}" already exists in this organization`);
    }

    const leaveType = await this.leaveTypeModel.create({
      organizationId: actor.organizationId,
      name: dto.name.trim(),
      code,
      description: dto.description?.trim() ?? null,
      defaultDaysPerYear: dto.defaultDaysPerYear ?? 12,
      isPaid: dto.isPaid ?? true,
      requiresApproval: dto.requiresApproval ?? true,
      carryForwardEnabled: dto.carryForwardEnabled ?? false,
      maxCarryForwardDays: dto.maxCarryForwardDays ?? 0,
      color: dto.color ?? '#635BDB',
      isActive: dto.isActive ?? true,
    } as LeaveType);

    let allocatedEmployees = 0;
    if (dto.autoAllocate && leaveType.isActive) {
      const year = new Date().getFullYear();
      const employees = await this.employeeModel.findAll({
        where: { organizationId: actor.organizationId, employmentStatus: 'active' },
        attributes: ['id'],
      });
      for (const emp of employees) {
        const [, created] = await this.balanceModel.findOrCreate({
          where: { employeeId: emp.id, leaveTypeId: leaveType.id, year },
          defaults: {
            organizationId: actor.organizationId,
            employeeId: emp.id,
            leaveTypeId: leaveType.id,
            year,
            allocatedDays: leaveType.defaultDaysPerYear,
            usedDays: 0,
          } as EmployeeLeaveBalance,
        });
        if (created) allocatedEmployees += 1;
      }
    }

    return {
      ...(leaveType.toJSON() as unknown as Record<string, unknown>),
      allocatedEmployees,
    };
  }

  async updateLeaveType(actor: AuthenticatedUser, id: string, dto: UpdateLeaveTypeDto) {
    const leaveType = await this.leaveTypeModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!leaveType) {
      throw new NotFoundException('Leave type not found');
    }

    if (dto.code) {
      const normalizedCode = dto.code.toUpperCase().trim();
      if (normalizedCode !== leaveType.code) {
        const duplicate = await this.leaveTypeModel.findOne({
          where: { organizationId: actor.organizationId, code: normalizedCode, id: { [Op.ne]: id } },
        });
        if (duplicate) {
          throw new ConflictException(`Leave type code "${normalizedCode}" already exists`);
        }
      }
    }

    await leaveType.update({
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.code !== undefined ? { code: dto.code.toUpperCase().trim() } : {}),
      ...(dto.description !== undefined ? { description: dto.description } : {}),
      ...(dto.defaultDaysPerYear !== undefined ? { defaultDaysPerYear: dto.defaultDaysPerYear } : {}),
      ...(dto.isPaid !== undefined ? { isPaid: dto.isPaid } : {}),
      ...(dto.requiresApproval !== undefined ? { requiresApproval: dto.requiresApproval } : {}),
      ...(dto.carryForwardEnabled !== undefined
        ? { carryForwardEnabled: dto.carryForwardEnabled }
        : {}),
      ...(dto.maxCarryForwardDays !== undefined
        ? { maxCarryForwardDays: dto.maxCarryForwardDays }
        : {}),
      ...(dto.color !== undefined ? { color: dto.color } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    });

    return leaveType;
  }

  async deleteLeaveType(actor: AuthenticatedUser, id: string) {
    const leaveType = await this.leaveTypeModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!leaveType) {
      throw new NotFoundException('Leave type not found');
    }

    const usedInRequests = await this.requestModel.count({
      where: { organizationId: actor.organizationId, leaveTypeId: id },
    });

    if (usedInRequests > 0) {
      await leaveType.update({ isActive: false });
      return {
        deleted: false,
        deactivated: true,
        message: 'Leave type is already used in leave requests and has been deactivated instead.',
        leaveType,
      };
    }

    await this.sequelize.transaction(async (transaction) => {
      await this.balanceModel.destroy({
        where: { organizationId: actor.organizationId, leaveTypeId: id },
        transaction,
      });
      await leaveType.destroy({ transaction });
    });

    return { deleted: true, deactivated: false, id };
  }

  async allocateForEmployee(organizationId: string, employeeId: string, year?: number) {
    const targetYear = year ?? new Date().getFullYear();
    const activeTypes = await this.leaveTypeModel.findAll({
      where: { organizationId, isActive: true },
    });
    let createdCount = 0;
    for (const lt of activeTypes) {
      const [, created] = await this.balanceModel.findOrCreate({
        where: { employeeId, leaveTypeId: lt.id, year: targetYear },
        defaults: {
          organizationId,
          employeeId,
          leaveTypeId: lt.id,
          year: targetYear,
          allocatedDays: lt.defaultDaysPerYear,
          usedDays: 0,
        } as EmployeeLeaveBalance,
      });
      if (created) createdCount += 1;
    }
    return createdCount;
  }

  async allocateBalances(actor: AuthenticatedUser, dto: AllocateLeaveBalancesDto) {
    const year = dto.year ?? new Date().getFullYear();
    const activeTypes = await this.leaveTypeModel.findAll({
      where: { organizationId: actor.organizationId, isActive: true },
    });

    const empWhere: Record<string, unknown> = {
      organizationId: actor.organizationId,
      employmentStatus: 'active',
    };
    if (dto.employeeId) {
      empWhere.id = dto.employeeId;
    }
    const employees = await this.employeeModel.findAll({
      where: empWhere,
      attributes: ['id'],
    });

    if (dto.employeeId && employees.length === 0) {
      throw new NotFoundException('Active employee not found in this organization');
    }

    let createdCount = 0;
    let updatedCount = 0;

    for (const emp of employees) {
      for (const lt of activeTypes) {
        const [balance, created] = await this.balanceModel.findOrCreate({
          where: { employeeId: emp.id, leaveTypeId: lt.id, year },
          defaults: {
            organizationId: actor.organizationId,
            employeeId: emp.id,
            leaveTypeId: lt.id,
            year,
            allocatedDays: lt.defaultDaysPerYear,
            usedDays: 0,
          } as EmployeeLeaveBalance,
        });
        if (created) {
          createdCount += 1;
        } else if (dto.syncAllocatedDays && balance.allocatedDays !== lt.defaultDaysPerYear) {
          await balance.update({ allocatedDays: lt.defaultDaysPerYear });
          updatedCount += 1;
        }
      }
    }

    return {
      year,
      employeesProcessed: employees.length,
      leaveTypesCount: activeTypes.length,
      createdCount,
      updatedCount,
    };
  }

  async getOrganizationBalances(
    actor: AuthenticatedUser,
    query: { year?: number; employeeId?: string },
  ) {
    const year = query.year ?? new Date().getFullYear();
    const where: Record<string, unknown> = {
      organizationId: actor.organizationId,
      year,
    };
    if (query.employeeId) {
      where.employeeId = query.employeeId;
    }

    const [balances, pendingRequests] = await Promise.all([
      this.balanceModel.findAll({
        where,
        include: [
          {
            model: Employee,
            as: 'employee',
            attributes: ['id', 'employeeCode', 'firstName', 'lastName'],
            include: [{ model: Department, attributes: ['id', 'name'] }],
          },
          {
            model: LeaveType,
            as: 'leaveType',
            attributes: ['id', 'name', 'code', 'color'],
          },
        ],
      }),
      this.requestModel.findAll({
        where: {
          organizationId: actor.organizationId,
          status: 'pending',
          ...(query.employeeId ? { employeeId: query.employeeId } : {}),
          startDate: { [Op.between]: [`${year}-01-01`, `${year}-12-31`] },
        },
        attributes: ['employeeId', 'leaveTypeId', 'totalDays'],
      }),
    ]);

    const pendingMap = new Map<string, number>();
    for (const req of pendingRequests) {
      const key = `${req.employeeId}:${req.leaveTypeId}`;
      pendingMap.set(key, Number(((pendingMap.get(key) ?? 0) + Number(req.totalDays || 0)).toFixed(1)));
    }

    return balances
      .map((b) => {
        const key = `${b.employeeId}:${b.leaveTypeId}`;
        const pendingDays = pendingMap.get(key) ?? 0;
        const remainingDays = Math.max(0, Number((b.allocatedDays - b.usedDays).toFixed(1)));
        return {
          id: b.id,
          year: b.year,
          allocatedDays: b.allocatedDays,
          usedDays: b.usedDays,
          pendingDays,
          remainingDays,
          employee: b.employee
            ? {
                id: b.employee.id,
                employeeCode: b.employee.employeeCode,
                firstName: b.employee.firstName,
                lastName: b.employee.lastName,
                department: b.employee.department
                  ? { id: b.employee.department.id, name: b.employee.department.name }
                  : null,
              }
            : null,
          leaveType: b.leaveType
            ? {
                id: b.leaveType.id,
                name: b.leaveType.name,
                code: b.leaveType.code,
                color: b.leaveType.color,
              }
            : null,
        };
      })
      .sort((a, b) => {
        const empCmp = (a.employee?.firstName ?? '').localeCompare(b.employee?.firstName ?? '');
        if (empCmp !== 0) return empCmp;
        return (a.leaveType?.name ?? '').localeCompare(b.leaveType?.name ?? '');
      });
  }

  async updateBalance(actor: AuthenticatedUser, id: string, dto: UpdateLeaveBalanceDto) {
    const balance = await this.balanceModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [
        {
          model: Employee,
          attributes: ['id', 'employeeCode', 'firstName', 'lastName'],
          include: [{ model: Department, attributes: ['id', 'name'] }],
        },
        { model: LeaveType, attributes: ['id', 'name', 'code', 'color'] },
      ],
    });
    if (!balance) {
      throw new NotFoundException('Leave balance record not found');
    }

    await balance.update({ allocatedDays: dto.allocatedDays });
    const remainingDays = Math.max(
      0,
      Number((balance.allocatedDays - balance.usedDays).toFixed(1)),
    );

    return {
      ...(balance.toJSON() as unknown as Record<string, unknown>),
      remainingDays,
    };
  }

  private async ensureBalances(organizationId: string, employeeId: string, year: number) {
    const types = await this.leaveTypeModel.findAll({
      where: { organizationId, isActive: true },
    });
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
      include: [{ model: Department, attributes: ['id', 'name'] }],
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

    const created = await this.requestModel.create({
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

    // Notify Super Admins / Org Admins / HR Admins by email (never fail submission if mail fails)
    try {
      const adminUsers = await this.userModel.findAll({
        where: { organizationId: actor.organizationId, status: 'active' },
        attributes: ['id', 'email', 'firstName', 'lastName'],
        include: [
          {
            model: Role,
            where: {
              status: 'active',
              [Op.or]: [{ isSuperAdmin: true }, { slug: { [Op.in]: ['org_admin', 'hr_admin'] } }],
            },
            attributes: ['id', 'slug', 'isSuperAdmin'],
            required: true,
          },
        ],
      });

      const requesterEmail = (actor.email || emp.email || '').toLowerCase().trim();
      const seenEmails = new Set<string>();
      const reviewUrl = `${this.getFrontendBaseUrl()}/attendance?tab=leave`;
      const employeeName = `${emp.firstName} ${emp.lastName}`.trim() || emp.email;
      const leaveTypeName = bal.leaveType?.name ?? 'Leave';

      for (const admin of adminUsers) {
        const email = admin.email?.toLowerCase().trim();
        if (!email || admin.id === actor.userId || email === requesterEmail || seenEmails.has(email)) {
          continue;
        }
        seenEmails.add(email);
        const recipientName = `${admin.firstName ?? ''} ${admin.lastName ?? ''}`.trim() || undefined;
        await this.mailService.sendLeaveRequestSubmittedEmail({
          to: email,
          recipientName,
          employeeName,
          employeeCode: emp.employeeCode,
          departmentName: emp.department?.name ?? null,
          leaveTypeName,
          startDate: dto.startDate,
          endDate: dto.endDate,
          totalDays,
          isHalfDay: dto.isHalfDay ?? false,
          reason: dto.reason.trim(),
          reviewUrl,
        });
      }
    } catch (err) {
      this.logger.error(
        `Failed to send leave request notification emails: ${(err as Error).message}`,
      );
    }

    return created;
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

    if (req.employee?.email) {
      try {
        const reviewer = await this.userModel.findByPk(actor.userId, {
          attributes: ['id', 'firstName', 'lastName', 'email'],
        });
        const reviewerName = reviewer
          ? `${reviewer.firstName ?? ''} ${reviewer.lastName ?? ''}`.trim() || reviewer.email
          : actor.email;
        const employeeName =
          `${req.employee.firstName ?? ''} ${req.employee.lastName ?? ''}`.trim() ||
          req.employee.email;

        await this.mailService.sendLeaveDecisionEmail({
          to: req.employee.email,
          employeeName,
          leaveTypeName: req.leaveType?.name ?? 'Leave',
          startDate: req.startDate,
          endDate: req.endDate,
          totalDays: req.totalDays,
          isHalfDay: req.isHalfDay,
          decision,
          reviewerName,
          reviewNote: reviewNote ?? null,
          portalUrl: `${this.getFrontendBaseUrl()}/attendance?tab=leave`,
        });
      } catch (err) {
        this.logger.error(
          `Failed to send leave decision email to ${req.employee.email}: ${(err as Error).message}`,
        );
      }
    }

    return req;
  }
}
