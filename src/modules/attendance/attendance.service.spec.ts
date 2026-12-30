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

  const makeService = (orgSettings: Record<string, unknown>) => {
    const recordModel = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation((data) => Promise.resolve({ id: 'rec-1', ...data })),
    };
    const correctionModel = {};
    const employeeModel = {
      findOne: jest.fn().mockResolvedValue({ id: 'emp-1', userId: 'u1', organizationId: 'org1' }),
    };
    const orgModel = {
      findByPk: jest.fn().mockResolvedValue({
        id: 'org1',
        workingHours: { start: '09:00', end: '18:00' },
        settings: orgSettings,
      }),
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
    const { service, recordModel } = makeService(geofenceOn);
    await service.checkIn(actor as never, {
      workMode: 'wfh',
      latitude: 13.5,
      longitude: 78.0,
    });
    expect(recordModel.create).toHaveBeenCalledWith(
      expect.objectContaining({ workMode: 'wfh' }),
    );
  });
});
