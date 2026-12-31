import { WeeklyTargetsService } from './weekly-targets.service';

describe('WeeklyTargetsService', () => {
  const actor = {
    userId: 'u-admin',
    organizationId: 'org-1',
    email: 'admin@example.com',
    roles: ['org_admin'],
    permissions: ['attendance.view', 'attendance.manage'],
    isSuperAdmin: false,
  };

  it('normalizes any date in a week to Monday..Sunday', () => {
    const service = new WeeklyTargetsService({} as never, {} as never, {} as never, {} as never);
    // 2026-12-30 is Wednesday -> Monday 2026-12-28 .. Sunday 2027-01-03
    expect(service.normalizeToMonday('2026-12-30')).toEqual({
      weekStart: '2026-12-28',
      weekEnd: '2027-01-03',
    });
    // Sunday 2027-01-03 -> Monday 2026-12-28
    expect(service.normalizeToMonday('2027-01-03')).toEqual({
      weekStart: '2026-12-28',
      weekEnd: '2027-01-03',
    });
  });

  it('resolves priority employee_override -> week_override -> default and computes achieved/pending', async () => {
    const targetModel = {
      findAll: jest.fn().mockResolvedValue([
        { id: 'ovr-org', employeeId: null, weekStartDate: '2026-12-28', targetHours: 32, reason: 'Holiday week' },
        { id: 'ovr-emp1', employeeId: 'emp-1', weekStartDate: '2026-12-28', targetHours: 24, reason: 'Part-time' },
      ]),
    };
    const recordModel = {
      findAll: jest.fn().mockResolvedValue([
        { employeeId: 'emp-1', workedMinutes: 1500 }, // 25h vs 24h -> achieved, extra 1h
        { employeeId: 'emp-2', workedMinutes: 1200 }, // 20h vs 32h (org override) -> pending, rem 12h
      ]),
    };
    const employeeModel = {
      findAll: jest.fn().mockResolvedValue([
        { id: 'emp-1', employeeCode: 'EMP-1', firstName: 'Alice', lastName: 'A', email: 'a@x.com' },
        { id: 'emp-2', employeeCode: 'EMP-2', firstName: 'Bob', lastName: 'B', email: 'b@x.com' },
      ]),
    };
    const orgModel = {
      findByPk: jest.fn().mockResolvedValue({ id: 'org-1', settings: { defaultWeeklyTargetHours: 40 } }),
    };

    const service = new WeeklyTargetsService(
      targetModel as never,
      recordModel as never,
      employeeModel as never,
      orgModel as never,
    );

    const res = await service.getWeeklyTargets(actor as never, { weekStart: '2026-12-30' });

    expect(res.weekStart).toBe('2026-12-28');
    expect(res.weekEnd).toBe('2027-01-03');
    expect(res.defaultWeeklyTargetHours).toBe(40);
    expect(res.summary).toEqual({ totalEmployees: 2, achievedCount: 1, pendingCount: 1 });

    const alice = res.items.find((i) => i.employee.id === 'emp-1')!;
    expect(alice.targetHours).toBe(24);
    expect(alice.workedHours).toBe(25);
    expect(alice.extraHours).toBe(1);
    expect(alice.remainingHours).toBe(0);
    expect(alice.status).toBe('achieved');
    expect(alice.targetSource).toBe('employee_override');

    const bob = res.items.find((i) => i.employee.id === 'emp-2')!;
    expect(bob.targetHours).toBe(32);
    expect(bob.workedHours).toBe(20);
    expect(bob.remainingHours).toBe(12);
    expect(bob.status).toBe('pending');
    expect(bob.targetSource).toBe('week_override');
  });

  it('upserts org-wide override cleanly when employeeId is null', async () => {
    const updateMock = jest.fn().mockResolvedValue(undefined);
    const targetModel = {
      findOne: jest.fn().mockResolvedValue({
        id: 'ovr-org',
        employeeId: null,
        targetHours: 32,
        reason: 'Old',
        update: updateMock,
      }),
      create: jest.fn(),
    };
    const service = new WeeklyTargetsService(
      targetModel as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await service.upsertOverride(actor as never, {
      weekStartDate: '2026-12-30',
      employeeId: null,
      targetHours: 36,
      reason: 'Short Friday',
    });

    expect(updateMock).toHaveBeenCalledWith({ targetHours: 36, reason: 'Short Friday' });
    expect(targetModel.create).not.toHaveBeenCalled();
  });
});
