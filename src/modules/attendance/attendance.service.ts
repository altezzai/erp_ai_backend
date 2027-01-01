import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Sequelize } from 'sequelize-typescript';
import { AttendanceRecord } from './models/attendance-record.model';
import { AttendanceCorrectionRequest } from './models/attendance-correction.model';
import { WfhRequest } from './models/wfh-request.model';
import { Employee } from '../employees/models/employee.model';
import { Department } from '../departments/models/department.model';
import { Designation } from '../designations/models/designation.model';
import { extractOfficeGeofence, Organization } from '../organizations/models/organization.model';
import { NotificationsService } from '../notifications/notifications.service';
import { buildPaginatedResult, normalizePagination } from '../../common/dto/pagination-query.dto';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import {
  CheckInDto,
  UpdateAttendanceRecordDto,
  UpsertAttendanceRecordDto,
} from './dto/attendance.dto';

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    @InjectModel(AttendanceRecord) private readonly recordModel: typeof AttendanceRecord,
    @InjectModel(AttendanceCorrectionRequest)
    private readonly correctionModel: typeof AttendanceCorrectionRequest,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(Organization) private readonly orgModel: typeof Organization,
    private readonly sequelize: Sequelize,
    private readonly notificationsService: NotificationsService,
    @Optional() @InjectModel(WfhRequest) private readonly wfhModel?: typeof WfhRequest,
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
    const workPolicy = emp.workPolicy || 'office_only';
    const workMode = dto?.workMode ?? (workPolicy === 'remote' ? 'remote' : 'office');
    const geofence = extractOfficeGeofence(org?.settings);

    // Enforce per-employee workPolicy + approved WFH for office_only employees
    if (workPolicy === 'office_only') {
      if (workMode === 'remote') {
        throw new BadRequestException(
          'Remote check-in is not permitted under your Office Only work policy.',
        );
      }
      if (workMode === 'wfh') {
        const todayIST = this.getTodayIST();
        const approvedWfh = this.wfhModel
          ? await this.wfhModel.findOne({
              where: {
                organizationId: actor.organizationId,
                employeeId: emp.id,
                status: 'approved',
                startDate: { [Op.lte]: todayIST },
                endDate: { [Op.gte]: todayIST },
              },
            })
          : null;
        if (!approvedWfh) {
          throw new BadRequestException(
            'Work From Home requires an approved WFH request for today.',
          );
        }
      }
    } else if (workPolicy === 'hybrid') {
      if (workMode === 'remote') {
        throw new BadRequestException(
          'Remote check-in is not permitted under your Hybrid work policy. Please choose Office or WFH.',
        );
      }
    }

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
      workPolicy !== 'remote' &&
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

  private calculateWorkedMinutes(
    checkInAt: Date | null,
    checkOutAt: Date | null,
    breakMinutes = 0,
  ): number {
    if (!checkInAt || !checkOutAt) return 0;
    if (checkOutAt.getTime() < checkInAt.getTime()) {
      throw new BadRequestException('Check-out time must be on or after check-in time');
    }
    const span = Math.round((checkOutAt.getTime() - checkInAt.getTime()) / 60000);
    return Math.max(0, span - Math.max(0, breakMinutes));
  }

  private async findRecordWithEmployee(organizationId: string, id: string) {
    return this.recordModel.findOne({
      where: { id, organizationId },
      include: [
        {
          model: Employee,
          attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl'],
          include: [
            { model: Department, attributes: ['id', 'name'] },
            { model: Designation, attributes: ['id', 'name'] },
          ],
        },
      ],
    });
  }

  async updateRecord(actor: AuthenticatedUser, id: string, dto: UpdateAttendanceRecordDto) {
    const record = await this.recordModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!record) {
      throw new NotFoundException('Attendance record not found');
    }

    const nextCheckInAt =
      dto.checkInAt !== undefined
        ? dto.checkInAt
          ? new Date(dto.checkInAt)
          : null
        : record.checkInAt;
    const nextCheckOutAt =
      dto.checkOutAt !== undefined
        ? dto.checkOutAt
          ? new Date(dto.checkOutAt)
          : null
        : record.checkOutAt;

    const timesChanged = dto.checkInAt !== undefined || dto.checkOutAt !== undefined;
    const nextWorkedMinutes = timesChanged
      ? this.calculateWorkedMinutes(nextCheckInAt, nextCheckOutAt, record.breakMinutes ?? 0)
      : record.workedMinutes;

    const nextStatus = dto.status ?? record.status;
    const nextIsLate =
      dto.status !== undefined ? dto.status === 'late' : record.isLate;

    await record.update({
      checkInAt: nextCheckInAt,
      checkOutAt: nextCheckOutAt,
      workedMinutes: nextWorkedMinutes,
      status: nextStatus,
      isLate: nextIsLate,
      workMode: dto.workMode ?? record.workMode,
      notes: dto.notes !== undefined ? dto.notes : record.notes,
    });

    return (await this.findRecordWithEmployee(actor.organizationId, record.id)) ?? record;
  }

  async upsertRecord(actor: AuthenticatedUser, dto: UpsertAttendanceRecordDto) {
    const employee = await this.employeeModel.findOne({
      where: { id: dto.employeeId, organizationId: actor.organizationId },
    });
    if (!employee) {
      throw new NotFoundException('Employee not found in this organization');
    }

    const existing = await this.recordModel.findOne({
      where: {
        organizationId: actor.organizationId,
        employeeId: dto.employeeId,
        attendanceDate: dto.attendanceDate,
      },
    });

    const checkInAt =
      dto.checkInAt !== undefined
        ? dto.checkInAt
          ? new Date(dto.checkInAt)
          : null
        : existing?.checkInAt ?? null;
    const checkOutAt =
      dto.checkOutAt !== undefined
        ? dto.checkOutAt
          ? new Date(dto.checkOutAt)
          : null
        : existing?.checkOutAt ?? null;

    const workedMinutes = this.calculateWorkedMinutes(
      checkInAt,
      checkOutAt,
      existing?.breakMinutes ?? 0,
    );

    if (existing) {
      await existing.update({
        checkInAt,
        checkOutAt,
        workedMinutes,
        status: dto.status,
        isLate: dto.status === 'late',
        workMode: dto.workMode ?? existing.workMode,
        notes: dto.notes !== undefined ? dto.notes : existing.notes,
      });
      return (await this.findRecordWithEmployee(actor.organizationId, existing.id)) ?? existing;
    }

    const created = await this.recordModel.create({
      organizationId: actor.organizationId,
      employeeId: dto.employeeId,
      attendanceDate: dto.attendanceDate,
      checkInAt,
      checkOutAt,
      workedMinutes,
      status: dto.status,
      isLate: dto.status === 'late',
      workMode: dto.workMode ?? 'office',
      notes: dto.notes ?? null,
    } as AttendanceRecord);

    return (await this.findRecordWithEmployee(actor.organizationId, created.id)) ?? created;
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

  private getTodayIST(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private buildShiftEndIST(attendanceDate: string, endTime?: string | null): Date {
    const raw = (endTime || '18:00').trim();
    const parts = raw.split(':');
    const h = Number(parts[0]);
    const m = Number(parts[1] ?? 0);
    const hh = String(Number.isFinite(h) && h >= 0 && h <= 23 ? h : 18).padStart(2, '0');
    const mm = String(Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0).padStart(2, '0');
    return new Date(`${attendanceDate}T${hh}:${mm}:00+05:30`);
  }

  @Cron('55 23 * * *', { timeZone: 'Asia/Kolkata' })
  async autoCheckOutOpenRecords(): Promise<{ date: string; autoCheckedOutCount: number }> {
    const todayIST = this.getTodayIST();

    const openRecords = await this.recordModel.findAll({
      where: {
        checkInAt: { [Op.ne]: null },
        checkOutAt: { [Op.is]: null },
        attendanceDate: { [Op.lte]: todayIST },
      },
    });

    if (openRecords.length === 0) {
      return { date: todayIST, autoCheckedOutCount: 0 };
    }

    const orgIds = Array.from(new Set(openRecords.map((r) => r.organizationId)));
    const orgs = await this.orgModel.findAll({
      where: { id: { [Op.in]: orgIds } },
      attributes: ['id', 'workingHours', 'timezone'],
    });
    const orgMap = new Map(orgs.map((o) => [o.id, o]));

    let autoCheckedOutCount = 0;

    for (const record of openRecords) {
      const org = orgMap.get(record.organizationId);
      const shiftEndAt = this.buildShiftEndIST(record.attendanceDate, org?.workingHours?.end);
      const checkInAt = new Date(record.checkInAt!);

      // Guard against late check-ins after shift end so workedMinutes is never negative
      const checkOutAt = shiftEndAt.getTime() < checkInAt.getTime() ? checkInAt : shiftEndAt;
      const workedMinutes = Math.max(
        0,
        Math.round((checkOutAt.getTime() - checkInAt.getTime()) / 60000),
      );

      const autoNote = 'Auto checked-out at shift end';
      const existingNotes = record.notes?.trim();
      const notes = existingNotes ? `${existingNotes} | ${autoNote}` : autoNote;

      await record.update({
        checkOutAt,
        workedMinutes,
        notes,
      });
      autoCheckedOutCount += 1;
    }

    this.logger.log(
      `Auto check-out (${todayIST} IST): closed ${autoCheckedOutCount} open attendance record(s)`,
    );

    return { date: todayIST, autoCheckedOutCount };
  }

  private getCurrentMonthRangeIST(): { startDate: string; endDate: string } {
    const todayIST = this.getTodayIST(); // YYYY-MM-DD
    const [yearStr, monthStr] = todayIST.split('-');
    const year = Number(yearStr);
    const month = Number(monthStr); // 1-12
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return {
      startDate: `${yearStr}-${monthStr}-01`,
      endDate: `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
    };
  }

  private aggregateModeBuckets(records: Array<{ workMode: string; workedMinutes: number }>) {
    const buckets = {
      office: { days: 0, minutes: 0 },
      wfh: { days: 0, minutes: 0 },
      remote: { days: 0, minutes: 0 },
    };

    for (const r of records) {
      const mode =
        r.workMode === 'wfh' ? 'wfh' : r.workMode === 'remote' ? 'remote' : 'office';
      buckets[mode].days += 1;
      buckets[mode].minutes += Number(r.workedMinutes || 0);
    }

    const toHours = (mins: number) => Number((mins / 60).toFixed(2));
    const office = { days: buckets.office.days, hours: toHours(buckets.office.minutes) };
    const wfh = { days: buckets.wfh.days, hours: toHours(buckets.wfh.minutes) };
    const remote = { days: buckets.remote.days, hours: toHours(buckets.remote.minutes) };
    const totalDays = office.days + wfh.days + remote.days;
    const totalHours = toHours(
      buckets.office.minutes + buckets.wfh.minutes + buckets.remote.minutes,
    );

    return { office, wfh, remote, totalDays, totalHours };
  }

  async getModeSummary(
    actor: AuthenticatedUser,
    query: { startDate?: string; endDate?: string; departmentId?: string; employeeId?: string },
  ) {
    const defaults = this.getCurrentMonthRangeIST();
    const startDate = query.startDate || defaults.startDate;
    const endDate = query.endDate || defaults.endDate;

    const empWhere: Record<string, unknown> = {
      organizationId: actor.organizationId,
      employmentStatus: 'active',
    };
    if (query.departmentId) empWhere.departmentId = query.departmentId;
    if (query.employeeId) empWhere.id = query.employeeId;

    const [employees, records] = await Promise.all([
      this.employeeModel.findAll({
        where: empWhere,
        attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl', 'workPolicy'],
        include: [
          { model: Department, attributes: ['id', 'name'] },
          { model: Designation, attributes: ['id', 'name'] },
        ],
        order: [['firstName', 'ASC']],
      }),
      this.recordModel.findAll({
        where: {
          organizationId: actor.organizationId,
          attendanceDate: { [Op.between]: [startDate, endDate] },
          status: { [Op.in]: ['present', 'late', 'wfh', 'half_day'] },
        },
        attributes: ['employeeId', 'workMode', 'workedMinutes'],
      }),
    ]);

    const empIdSet = new Set(employees.map((e) => e.id));
    const recordsByEmp = new Map<string, Array<{ workMode: string; workedMinutes: number }>>();
    const filteredRecords: Array<{ workMode: string; workedMinutes: number }> = [];

    for (const r of records) {
      if (!empIdSet.has(r.employeeId)) continue;
      const entry = { workMode: r.workMode, workedMinutes: Number(r.workedMinutes || 0) };
      filteredRecords.push(entry);
      const arr = recordsByEmp.get(r.employeeId) ?? [];
      arr.push(entry);
      recordsByEmp.set(r.employeeId, arr);
    }

    const totals = this.aggregateModeBuckets(filteredRecords);
    const items = employees.map((emp) => {
      const empSummary = this.aggregateModeBuckets(recordsByEmp.get(emp.id) ?? []);
      return {
        employee: {
          id: emp.id,
          employeeCode: emp.employeeCode,
          firstName: emp.firstName,
          lastName: emp.lastName,
          email: emp.email,
          profilePhotoUrl: emp.profilePhotoUrl,
          workPolicy: emp.workPolicy,
          department: emp.department ? { id: emp.department.id, name: emp.department.name } : null,
          designation: emp.designation
            ? { id: emp.designation.id, name: emp.designation.name }
            : null,
        },
        ...empSummary,
      };
    });

    return {
      startDate,
      endDate,
      totals,
      items,
    };
  }

  async getMyModeSummary(
    actor: AuthenticatedUser,
    query: { startDate?: string; endDate?: string },
  ) {
    const emp = await this.requireEmployee(actor);
    const defaults = this.getCurrentMonthRangeIST();
    const startDate = query.startDate || defaults.startDate;
    const endDate = query.endDate || defaults.endDate;

    const records = await this.recordModel.findAll({
      where: {
        organizationId: actor.organizationId,
        employeeId: emp.id,
        attendanceDate: { [Op.between]: [startDate, endDate] },
        status: { [Op.in]: ['present', 'late', 'wfh', 'half_day'] },
      },
      attributes: ['workMode', 'workedMinutes'],
    });

    const totals = this.aggregateModeBuckets(
      records.map((r) => ({ workMode: r.workMode, workedMinutes: Number(r.workedMinutes || 0) })),
    );

    return {
      startDate,
      endDate,
      totals,
    };
  }
}
