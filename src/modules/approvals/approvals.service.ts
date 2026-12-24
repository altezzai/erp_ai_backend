import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { LeaveRequest } from '../leave-management/models/leave-request.model';
import { LeaveType } from '../leave-management/models/leave-type.model';
import { AttendanceCorrectionRequest } from '../attendance/models/attendance-correction.model';
import { Timesheet } from '../timesheets/models/timesheet.model';
import { EmployeeReport } from '../employee-reports/models/employee-report.model';
import { Employee } from '../employees/models/employee.model';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class ApprovalsService {
  constructor(
    @InjectModel(LeaveRequest) private readonly leaveModel: typeof LeaveRequest,
    @InjectModel(AttendanceCorrectionRequest)
    private readonly correctionModel: typeof AttendanceCorrectionRequest,
    @InjectModel(Timesheet) private readonly timesheetModel: typeof Timesheet,
    @InjectModel(EmployeeReport) private readonly reportModel: typeof EmployeeReport,
  ) {}

  async getInbox(actor: AuthenticatedUser) {
    const orgId = actor.organizationId;
    const [pendingLeaves, pendingCorrections, pendingTimesheets, pendingReports] = await Promise.all([
      this.leaveModel.findAll({
        where: { organizationId: orgId, status: 'pending' },
        include: [
          { model: Employee, attributes: ['id', 'firstName', 'lastName', 'employeeCode'] },
          { model: LeaveType, attributes: ['id', 'name', 'color'] },
        ],
        order: [['createdAt', 'DESC']],
      }),
      this.correctionModel.findAll({
        where: { organizationId: orgId, status: 'pending' },
        include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName', 'employeeCode'] }],
        order: [['createdAt', 'DESC']],
      }),
      this.timesheetModel.findAll({
        where: { organizationId: orgId, status: 'submitted' },
        include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName', 'employeeCode'] }],
        order: [['submittedAt', 'DESC']],
      }),
      this.reportModel.findAll({
        where: { organizationId: orgId, status: 'submitted' },
        include: [{ model: Employee, attributes: ['id', 'firstName', 'lastName', 'employeeCode'] }],
        order: [['createdAt', 'DESC']],
      }),
    ]);

    return {
      counts: {
        totalPending:
          pendingLeaves.length +
          pendingCorrections.length +
          pendingTimesheets.length +
          pendingReports.length,
        leaves: pendingLeaves.length,
        attendanceCorrections: pendingCorrections.length,
        timesheets: pendingTimesheets.length,
        reports: pendingReports.length,
      },
      pendingLeaves,
      pendingCorrections,
      pendingTimesheets,
      pendingReports,
    };
  }
}
