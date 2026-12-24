import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AttendanceRecord } from './models/attendance-record.model';
import { AttendanceCorrectionRequest } from './models/attendance-correction.model';
import { Employee } from '../employees/models/employee.model';
import { Organization } from '../organizations/models/organization.model';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class AttendanceService {
  constructor(
    @InjectModel(AttendanceRecord) private readonly recordModel: typeof AttendanceRecord,
    @InjectModel(AttendanceCorrectionRequest)
    private readonly correctionModel: typeof AttendanceCorrectionRequest,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Organization) private readonly orgModel: typeof Organization,
    private readonly sequelize: Sequelize,
    private readonly notificationsService: NotificationsService,
  ) {}

  private async requireEmployee(actor: AuthenticatedUser) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!emp) throw new BadRequestException('Employee profile not linked to your account');
    return emp;
  }

  private parseHhMm(hhmm: string): number {
    const [h, m] = hhmm.split(':').map(Number);
    return (h || 9) * 60 + (m || 0);
  }

  async checkIn(
    actor: AuthenticatedUser,
    dto?: { workMode?: 'office' | 'wfh' | 'remote'; notes?: string },
  ) {
    const emp = await this.requireEmployee(actor);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    const existing = await this.recordModel.findOne({
      where: { organizationId: actor.organizationId, employeeId: emp.id, attendanceDate: todayStr },
    });
    if (existing && existing.checkInAt) {
      throw new ConflictException('You have already checked in today');
    }

    const org = await this.orgModel.findByPk(actor.organizationId);
    const startMins = this.parseHhMm(org?.workingHours?.start ?? '09:00');
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const isLate = nowMins > startMins + 15; // 15-minute grace period
    const workMode = dto?.workMode ?? 'office';
    const status = workMode === 'wfh' ? 'wfh' : isLate ? 'late' : 'present';

    if (existing) {
      await existing.update({ checkInAt: now, isLate, workMode, status, notes: dto?.notes ?? existing.notes });
      return existing;
    }

    return this.recordModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      attendanceDate: todayStr,
      checkInAt: now,
      status,
      isLate,
      workMode,
      notes: dto?.notes ?? null,
    } as AttendanceRecord);
  }

  async checkOut(actor: AuthenticatedUser, dto?: { breakMinutes?: number; notes?: string }) {
    const emp = await this.requireEmployee(actor);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);

    const record = await this.recordModel.findOne({
      where: { organizationId: actor.organizationId, employeeId: emp.id, attendanceDate: todayStr },
    });
    if (!record || !record.checkInAt) {
      throw new BadRequestException('No active check-in found for today');
    }
    if (record.checkOutAt) {
      throw new ConflictException('You have already checked out today');
    }

    const breakMinutes = Math.max(0, Math.round(dto?.breakMinutes ?? record.breakMinutes ?? 0));
    const totalSpanMinutes = Math.max(0, Math.round((now.getTime() - record.checkInAt.getTime()) / 60000));
    const workedMinutes = Math.max(0, totalSpanMinutes - breakMinutes);

    const org = await this.orgModel.findByPk(actor.organizationId);
    const endMins = this.parseHhMm(org?.workingHours?.end ?? '18:00');
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const isEarlyDeparture = nowMins < endMins - 15;

    await record.update({
      checkOutAt: now,
      breakMinutes,
      workedMinutes,
      isEarlyDeparture,
      notes: dto?.notes ?? record.notes,
    });
    return record;
  }

  async getMyRecords(actor: AuthenticatedUser, limit = 31) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!emp) return { today: null, items: [] };

    const todayStr = new Date().toISOString().slice(0, 10);
    const items = await this.recordModel.findAll({
      where: { organizationId: actor.organizationId, employeeId: emp.id },
      order: [['attendanceDate', 'DESC']],
      limit,
    });
    const today = items.find((r) => r.attendanceDate === todayStr) ?? null;
    return { today, items };
  }

  async getOrganizationSummary(actor: AuthenticatedUser, date?: string) {
    const targetDate = date || new Date().toISOString().slice(0, 10);
    const [totalActiveEmployees, todayRecords, pendingCorrections] = await Promise.all([
      this.employeeModel.count({
        where: { organizationId: actor.organizationId, employmentStatus: 'active' },
      }),
      this.recordModel.findAll({
        where: { organizationId: actor.organizationId, attendanceDate: targetDate },
        include: [{ model: Employee, attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'profilePhotoUrl'] }],
        order: [['checkInAt', 'ASC']],
      }),
      this.correctionModel.findAll({
        where: { organizationId: actor.organizationId, status: 'pending' },
        include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName', 'employeeCode'] }],
        order: [['createdAt', 'DESC']],
      }),
    ]);

    const presentCount = todayRecords.filter((r) => ['present', 'late', 'wfh', 'half_day'].includes(r.status)).length;
    const onLeaveCount = todayRecords.filter((r) => r.status === 'on_leave').length;
    const lateCount = todayRecords.filter((r) => r.isLate).length;
    const currentlyWorkingCount = todayRecords.filter((r) => r.checkInAt && !r.checkOutAt).length;
    const absentCount = Math.max(0, totalActiveEmployees - presentCount - onLeaveCount);
    const attendanceRate =
      totalActiveEmployees > 0 ? Math.round((presentCount / totalActiveEmployees) * 100) : 0;

    return {
      date: targetDate,
      stats: {
        totalActiveEmployees,
        presentCount,
        absentCount,
        onLeaveCount,
        lateCount,
        currentlyWorkingCount,
        attendanceRate,
      },
      records: todayRecords,
      pendingCorrections,
    };
  }

  async requestCorrection(
    actor: AuthenticatedUser,
    dto: { attendanceDate: string; requestedCheckIn?: string; requestedCheckOut?: string; reason: string },
  ) {
    const emp = await this.requireEmployee(actor);
    return this.correctionModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      attendanceDate: dto.attendanceDate,
      requestedCheckIn: dto.requestedCheckIn ? new Date(dto.requestedCheckIn) : null,
      requestedCheckOut: dto.requestedCheckOut ? new Date(dto.requestedCheckOut) : null,
      reason: dto.reason.trim(),
      status: 'pending',
    } as AttendanceCorrectionRequest);
  }

  async reviewCorrection(
    actor: AuthenticatedUser,
    id: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string,
  ) {
    const req = await this.correctionModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [{ model: Employee }],
    });
    if (!req) throw new NotFoundException('Attendance correction request not found');
    if (req.status !== 'pending') throw new BadRequestException('Correction request already reviewed');

    await this.sequelize.transaction(async (transaction) => {
      await req.update(
        { status: decision, reviewedBy: actor.userId, reviewedAt: new Date(), reviewNote: reviewNote ?? null },
        { transaction },
      );

      if (decision === 'approved') {
        const [record] = await this.recordModel.findOrCreate({
          where: {
            organizationId: actor.organizationId,
            employeeId: req.employeeId,
            attendanceDate: req.attendanceDate,
          },
          defaults: {
            organizationId: actor.organizationId,
            employeeId: req.employeeId,
            attendanceDate: req.attendanceDate,
            status: 'present',
          } as AttendanceRecord,
          transaction,
        });

        const checkInAt = req.requestedCheckIn ?? record.checkInAt;
        const checkOutAt = req.requestedCheckOut ?? record.checkOutAt;
        const workedMinutes =
          checkInAt && checkOutAt
            ? Math.max(0, Math.round((checkOutAt.getTime() - checkInAt.getTime()) / 60000) - record.breakMinutes)
            : record.workedMinutes;

        await record.update({ checkInAt, checkOutAt, workedMinutes, status: 'present' }, { transaction });
      }
    });

    if (req.employee?.userId) {
      await this.notificationsService.create({
        organizationId: actor.organizationId,
        userId: req.employee.userId,
        title: `Attendance correction ${decision}`,
        message: `Your correction request for ${req.attendanceDate} was ${decision}.`,
        type: decision === 'approved' ? 'success' : 'warning',
        link: '/attendance',
      });
    }

    return req;
  }
}
