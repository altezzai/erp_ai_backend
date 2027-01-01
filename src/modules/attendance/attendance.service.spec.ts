import { BadRequestException } from '@nestjs/common';
import { AttendanceService } from './attendance.service';

describe('AttendanceService (Office Geofencing)', () => {
  const actor = {
    userId: 'u1',
    organizationId: 'org1',
    email: 'dev@example.com',
    roles: ['employee'],
    permissions: [],
    isSuperAdmin: false,
  };

  const makeService = (
    orgSettings: Record<string, unknown>,
    opts: { workPolicy?: 'office_only' | 'hybrid' | 'remote'; approvedWfh?: unknown } = {},
  ) => {
    const recordModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation((data) => Promise.resolve({ id: 'rec-1', ...data })),
    };
    const correctionModel = {};
    const employeeModel = {
      findOne: jest.fn().mockResolvedValue({
        id: 'emp-1',
        userId: 'u1',
        organizationId: 'org1',
        workPolicy: opts.workPolicy ?? 'office_only',
      }),
    };
    const orgModel = {
      findByPk: jest.fn().mockResolvedValue({
        id: 'org1',
        workingHours: { start: '09:00', end: '18:00' },
        settings: orgSettings,
      }),
    };
    const wfhModel = {
      findOne: jest.fn().mockResolvedValue(opts.approvedWfh ?? null),
    };
    const sequelize = { transaction: jest.fn((cb) => cb({})) };
    const notificationsService = { create: jest.fn() };

    const service = new AttendanceService(
      recordModel as never,
      correctionModel as never,
      employeeModel as never,
      orgModel as never,
      sequelize as never,
      notificationsService as never,
      wfhModel as never,
    );

    return { service, recordModel };
  };

  const geofenceOn = {
    officeGeofenceEnabled: true,
    officeLatitude: 12.9716,
    officeLongitude: 77.5946,
    officeRadiusMeters: 200,
    officeLocationLabel: 'Altezzai HQ',
  };

  it('requires latitude and longitude for WFO check-in when geofence is enabled', async () => {
    const { service } = makeService(geofenceOn);
    await expect(service.checkIn(actor as never, { workMode: 'office' })).rejects.toThrow(
      new BadRequestException('Location access is required for Work From Office check-in.'),
    );
  });

  it('rejects WFO check-in outside officeRadiusMeters with distance in message', async () => {
    const { service } = makeService(geofenceOn);
    // ~1.1 km north of office
    await expect(
      service.checkIn(actor as never, {
        workMode: 'office',
        latitude: 12.9816,
        longitude: 77.5946,
      }),
    ).rejects.toThrow(/away from the office \(allowed radius: 200m\)/);
  });

  it('allows WFO check-in inside radius and saves coordinates + distance', async () => {
    const { service, recordModel } = makeService(geofenceOn);
    // ~55m away
    const res = await service.checkIn(actor as never, {
      workMode: 'office',
      latitude: 12.9721,
      longitude: 77.5946,
    });

    expect(recordModel.create).toHaveBeenCalledWith(
      expect.objectContaining({
        workMode: 'office',
        checkInLatitude: 12.9721,
        checkInLongitude: 77.5946,
        checkInDistanceMeters: expect.any(Number),
      }),
    );
    expect(res.checkInDistanceMeters).toBeLessThanOrEqual(200);
  });

  it('does not block WFH or remote check-in even when far from office', async () => {
    const { service, recordModel } = makeService(geofenceOn, { workPolicy: 'hybrid' });
    await service.checkIn(actor as never, {
      workMode: 'wfh',
      latitude: 13.5,
      longitude: 78.0,
    });
    expect(recordModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ workMode: 'wfh' }),
    );
  });

  it('blocks WFH for office_only employee without approved WFH request, and allows when approved', async () => {
    const { service: deniedSvc } = makeService(geofenceOn, {
      workPolicy: 'office_only',
      approvedWfh: null,
    });
    await expect(deniedSvc.checkIn(actor as never, { workMode: 'wfh' })).rejects.toThrow(
      new BadRequestException('Work From Home requires an approved WFH request for today.'),
    );

    await expect(deniedSvc.checkIn(actor as never, { workMode: 'remote' })).rejects.toThrow(
      BadRequestException,
    );

    const { service: allowedSvc, recordModel } = makeService(geofenceOn, {
      workPolicy: 'office_only',
      approvedWfh: { id: 'wfh-1', status: 'approved' },
    });
    await allowedSvc.checkIn(actor as never, { workMode: 'wfh' });
    expect(recordModel.create).toHaveBeenCalledWith(expect.objectContaining({ workMode: 'wfh' }));
  });

  it('aggregates category-wise Office/WFH/Remote mode summary correctly', async () => {
    const recordModel = {
      findAll: jest.fn().mockResolvedValue([
        { employeeId: 'emp-1', workMode: 'office', workedMinutes: 480 },
        { employeeId: 'emp-1', workMode: 'wfh', workedMinutes: 420 },
        { employeeId: 'emp-2', workMode: 'remote', workedMinutes: 540 },
      ]),
    };
    const employeeModel = {
      findAll: jest.fn().mockResolvedValue([
        { id: 'emp-1', employeeCode: 'E1', firstName: 'A', lastName: 'One', email: 'a@x.com', workPolicy: 'hybrid' },
        { id: 'emp-2', employeeCode: 'E2', firstName: 'B', lastName: 'Two', email: 'b@x.com', workPolicy: 'remote' },
      ]),
    };
    const service = new AttendanceService(
      recordModel as never,
      {} as never,
      employeeModel as never,
      {} as never,
      {} as never,
      {} as never,
    );

    const summary = await service.getModeSummary(actor as never, {
      startDate: '2027-01-01',
      endDate: '2027-01-31',
    });

    expect(summary.totals).toEqual({
      office: { days: 1, hours: 8 },
      wfh: { days: 1, hours: 7 },
      remote: { days: 1, hours: 9 },
      totalDays: 3,
      totalHours: 24,
    });
    expect(summary.items).toHaveLength(2);
  });

  it('recalculates workedMinutes when HR/Admin edits checkInAt and checkOutAt', async () => {
    const updateMock = jest.fn().mockResolvedValue(undefined);
    const existingRecord = {
      id: 'rec-1',
      organizationId: 'org1',
      checkInAt: new Date('2026-12-30T09:00:00.000Z'),
      checkOutAt: null,
      breakMinutes: 0,
      workedMinutes: 0,
      status: 'present',
      isLate: false,
      workMode: 'office',
      notes: null,
      update: updateMock,
    };
    const recordModel = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(existingRecord)
        .mockResolvedValueOnce({ ...existingRecord, workedMinutes: 540 }),
    };
    const service = new AttendanceService(
      recordModel as never,
      {} as never,
      {} as never,
      {} as never,
      { transaction: jest.fn((cb) => cb({})) } as never,
      { create: jest.fn() } as never,
    );

    const updated = await service.updateRecord(actor as never, 'rec-1', {
      checkOutAt: '2026-12-30T18:00:00.000Z',
      status: 'present',
      notes: 'Manual checkout adjustment',
    });

    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        workedMinutes: 540,
        status: 'present',
        notes: 'Manual checkout adjustment',
      }),
    );
    expect(updated.workedMinutes).toBe(540);
  });

  it('upserts manual attendance record by employeeId + attendanceDate and computes workedMinutes', async () => {
    const createMock = jest.fn().mockResolvedValue({ id: 'rec-new', workedMinutes: 480 });
    const recordModel = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'rec-new', workedMinutes: 480, employee: { id: 'emp-1' } }),
      create: createMock,
    };
    const employeeModel = {
      findOne: jest.fn().mockResolvedValue({ id: 'emp-1', organizationId: 'org1' }),
    };
    const service = new AttendanceService(
      recordModel as never,
      {} as never,
      employeeModel as never,
      {} as never,
      { transaction: jest.fn((cb) => cb({})) } as never,
      { create: jest.fn() } as never,
    );

    await service.upsertRecord(actor as never, {
      employeeId: 'emp-1',
      attendanceDate: '2026-12-30',
      checkInAt: '2026-12-30T09:00:00.000Z',
      checkOutAt: '2026-12-30T17:00:00.000Z',
      status: 'wfh',
      workMode: 'wfh',
      notes: 'Approved WFH manual entry',
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        employeeId: 'emp-1',
        attendanceDate: '2026-12-30',
        workedMinutes: 480,
        status: 'wfh',
        workMode: 'wfh',
      }),
    );
  });

  it('auto checks out open records at shift end in IST and guards late check-ins', async () => {
    const updateNormal = jest.fn().mockResolvedValue(undefined);
    const updateLate = jest.fn().mockResolvedValue(undefined);

    const recordModel = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 'rec-normal',
          organizationId: 'org1',
          attendanceDate: '2026-12-31',
          checkInAt: new Date('2026-12-31T09:30:00+05:30'),
          checkOutAt: null,
          notes: 'Morning standup',
          update: updateNormal,
        },
        {
          id: 'rec-late',
          organizationId: 'org1',
          attendanceDate: '2026-12-31',
          checkInAt: new Date('2026-12-31T19:00:00+05:30'),
          checkOutAt: null,
          notes: null,
          update: updateLate,
        },
      ]),
    };
    const orgModel = {
      findAll: jest.fn().mockResolvedValue([
        {
          id: 'org1',
          workingHours: { start: '09:00', end: '18:00' },
          timezone: 'Asia/Kolkata',
        },
      ]),
    };

    const service = new AttendanceService(
      recordModel as never,
      {} as never,
      {} as never,
      orgModel as never,
      { transaction: jest.fn((cb) => cb({})) } as never,
      { create: jest.fn() } as never,
    );

    const res = await service.autoCheckOutOpenRecords();
    expect(res.autoCheckedOutCount).toBe(2);

    // Normal check-in at 09:30 IST -> auto check-out at 18:00 IST = 510 minutes
    expect(updateNormal).toHaveBeenCalledWith({
      checkOutAt: new Date('2026-12-31T18:00:00+05:30'),
      workedMinutes: 510,
      notes: 'Morning standup | Auto checked-out at shift end',
    });

    // Late check-in at 19:00 IST (> 18:00 shift end) -> checkOutAt = checkInAt, workedMinutes = 0
    expect(updateLate).toHaveBeenCalledWith({
      checkOutAt: new Date('2026-12-31T19:00:00+05:30'),
      workedMinutes: 0,
      notes: 'Auto checked-out at shift end',
    });
  });
});
