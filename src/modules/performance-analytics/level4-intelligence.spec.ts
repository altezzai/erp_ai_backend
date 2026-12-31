import { BadRequestException, ConflictException } from '@nestjs/common';
import { AttendanceService } from '../attendance/attendance.service';
import { LeaveManagementService } from '../leave-management/leave-management.service';
import { WorkloadService } from '../workload/workload.service';
import { PerformanceAnalyticsService } from './performance-analytics.service';
import { EmployeeGoalsService } from '../employee-goals/employee-goals.service';
import { AutomationEngineService } from '../automation-engine/automation-engine.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

describe('Level 4 Intelligence, Attendance, Leave, Workload & Automation', () => {
  const actor: AuthenticatedUser = {
    userId: 'u1',
    email: 'emp@example.com',
    organizationId: 'org-1',
    roles: ['employee'],
    permissions: [],
    isSuperAdmin: false,
  };

  it('prevents duplicate active check-in on the same day', async () => {
    const recordModel = { findOne: jest.fn().mockResolvedValue({ id: 'a1', checkInAt: new Date() }) };
    const employeeModel = { findOne: jest.fn().mockResolvedValue({ id: 'emp-1' }) };
    const svc = new AttendanceService(
      recordModel as never,
      {} as never,
      employeeModel as never,
      {} as never,
      {} as never,
      {} as never,
    );

    await expect(svc.checkIn(actor)).rejects.toThrow(ConflictException);
  });

  it('validates leave date ranges and half-day calculations', () => {
    const svc = new LeaveManagementService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    expect(svc.calculateLeaveDays('2026-05-01', '2026-05-03', false)).toBe(3);
    expect(svc.calculateLeaveDays('2026-05-01', '2026-05-01', true)).toBe(0.5);
    expect(() => svc.calculateLeaveDays('2026-05-05', '2026-05-01', false)).toThrow(BadRequestException);
  });

  it('classifies employee workload accurately against configurable thresholds', () => {
    const svc = new WorkloadService({} as never, {} as never, {} as never, {} as never, {} as never, {} as never);
    expect(svc.classifyWorkload(1, 4)).toBe('underutilized');
    expect(svc.classifyWorkload(4, 20)).toBe('balanced');
    expect(svc.classifyWorkload(6, 25)).toBe('high_workload');
    expect(svc.classifyWorkload(9, 45)).toBe('overloaded');
  });

  it('returns insufficientData instead of misleading performance score when task count < 2', () => {
    const svc = new PerformanceAnalyticsService(
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const res = svc.computeTransparentScore({
      totalTasks: 1,
      completedTasks: 1,
      onTimeTasks: 1,
      tasksWithDueDate: 1,
      reopenedCount: 0,
      avgGoalProgress: null,
      collaborationEvents: 0,
    });
    expect(res.insufficientData).toBe(true);
    expect(res.score).toBeNull();
  });

  it('computes goal progress percentages accurately and clamps to 0-100', () => {
    const svc = new EmployeeGoalsService({} as never);
    expect(svc.computeProgress(12, 20)).toBe(60);
    expect(svc.computeProgress(25, 20)).toBe(100);
    expect(svc.computeProgress(5, 0)).toBe(0);
  });

  it('evaluates automation rule conditions safely', () => {
    const svc = new AutomationEngineService({} as never, {} as never, {} as never, {} as never);
    expect(
      svc.evaluateConditions(
        [
          { field: 'activeTasks', operator: 'gte', value: 8 },
          { field: 'status', operator: 'neq', value: 'done' },
        ],
        { activeTasks: 10, status: 'in_progress' },
      ),
    ).toBe(true);
    expect(
      svc.evaluateConditions([{ field: 'activeTasks', operator: 'gte', value: 8 }], { activeTasks: 3 }),
    ).toBe(false);
  });
});
