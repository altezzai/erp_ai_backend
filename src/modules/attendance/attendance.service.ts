import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AttendanceRecord } from './models/attendance-record.model';
import { AttendanceCorrectionRequest } from './models/attendance-correction.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { extractOfficeGeofence, Organization } from '../organizations/models/organization.model';
import { NotificationsService } from '../notifications/notifications.service';
import { buildPaginatedResult, normalizePagination } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { CheckInDto } from './dto/attendance.dto';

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

  calculateDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371000; // Earth radius in meters
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  async checkIn(actor: AuthenticatedUser, dto?: CheckInDto) {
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
    const workMode = dto?.workMode ?? 'office';
    const geofence = extractOfficeGeofence(org?.settings);

    const hasCoords =
      typeof dto?.latitude === 'number' &&
      Number.isFinite(dto.latitude) &&
      typeof dto?.longitude === 'number' &&
      Number.isFinite(dto.longitude);

    let checkInLatitude: number | null = hasCoords ? dto!.latitude! : null;
    let checkInLongitude: number | null = hasCoords ? dto!.longitude! : null;
    let checkInDistanceMeters: number | null = null;

    if (hasCoords && geofence.officeLatitude !== null && geofence.officeLongitude !== null) {
      checkInDistanceMeters = Math.round(
        this.calculateDistanceMeters(
          dto!.latitude!,
          dto!.longitude!,
          geofence.officeLatitude,
          geofence.officeLongitude,
        ),
      );
    }

    if (
      workMode === 'office' &&
      geofence.officeGeofenceEnabled &&
      geofence.officeLatitude !== null &&
      geofence.officeLongitude !== null
    ) {
      if (!hasCoords) {
        throw new BadRequestException('Location access is required for Work From Office check-in.');
      }
      if (checkInDistanceMeters !== null && checkInDistanceMeters > geofence.officeRadiusMeters) {
        throw new BadRequestException(
          `You are ${Math.round(checkInDistanceMeters)}m away from the office (allowed radius: ${geofence.officeRadiusMeters}m). Please check in near the office or choose WFH/Remote.`,
        );
      }
    }

    const startMins = this.parseHhMm(org?.workingHours?.start ?? '09:00');
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const isLate = nowMins > startMins + 15; // 15-minute grace period
    const status = workMode === 'wfh' ? 'wfh' : isLate ? 'late' : 'present';

    if (existing) {
      await existing.update({
        checkInAt: now,
        isLate,
        workMode,
        status,
        notes: dto?.notes ?? existing.notes,
        checkInLatitude,
        checkInLongitude,
        checkInDistanceMeters,
      });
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
      checkInLatitude,
      checkInLongitude,
      checkInDistanceMeters,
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

  async getRecords(
    actor: AuthenticatedUser,
    query: {
      employeeId?: string;
      departmentId?: string;
      startDate?: string;
      endDate?: string;
      status?: string;
      workMode?: string;
      page?: number | string;
      limit?: number | string;
    },
  ) {
    const { page, limit, offset } = normalizePagination(query, 20);
    const where: Record<string, unknown> = { organizationId: actor.organizationId };

    if (query.employeeId) where.employeeId = query.employeeId;
    if (query.status) where.status = query.status;
    if (query.workMode) where.workMode = query.workMode;

    if (query.startDate && query.endDate) {
      where.attendanceDate = { [Op.between]: [query.startDate, query.endDate] };
    } else if (query.startDate) {
      where.attendanceDate = { [Op.gte]: query.startDate };
    } else if (query.endDate) {
      where.attendanceDate = { [Op.lte]: query.endDate };
    }

    const employeeInclude: Record<string, unknown> = {
      model: Employee,
      attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
      include: [
        { model: Department, attributes: ['id', 'name'] },
        { model: Designation, attributes: ['id', 'name'] },
      ],
    };

    if (query.departmentId) {
      employeeInclude.where = { departmentId: query.departmentId };
      employeeInclude.required = true;
    }

    const { rows, count } = await this.recordModel.findAndCountAll({
      where,
      attributes: [
        'id',
        'attendanceDate',
        'checkInAt',
        'checkOutAt',
        'workedMinutes',
        'status',
        'workMode',
        'notes',
        'checkInLatitude',
        'checkInLongitude',
        'checkInDistanceMeters',
      ],
      include: [employeeInclude],
      order: [
        ['attendanceDate', 'DESC'],
        ['checkInAt', 'DESC'],
      ],
      limit,
      offset,
      distinct: true,
    });

    return buildPaginatedResult(rows, count, page, limit);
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
