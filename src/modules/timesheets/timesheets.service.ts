import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { Timesheet } from './models/timesheet.model';
import { Worklog } from '../worklogs/models/worklog.model';
import { Employee } from '../employees/models/employee.model';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class TimesheetsService {
  constructor(
    @InjectModel(Timesheet) private readonly timesheetModel: typeof Timesheet,
    @InjectModel(Worklog) private readonly worklogModel: typeof Worklog,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    private readonly notificationsService: NotificationsService,
  ) {}

  async findAll(actor: AuthenticatedUser, query: { employeeId?: string; status?: string }) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    const isManager =
      actor.isSuperAdmin ||
      actor.roles.some((r) => ['org_admin', 'hr_admin', 'project_manager', 'project_lead', 'team_leader'].includes(r));

    if (!isManager) {
      const emp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
      });
      if (!emp) return [];
      where.employeeId = emp.id;
    } else if (query.employeeId) {
      where.employeeId = query.employeeId;
    }

    if (query.status) where.status = query.status;

    return this.timesheetModel.findAll({
      where,
      include: [
        { model: Employee, attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl'] },
      ],
      order: [['periodStart', 'DESC']],
      limit: 100,
    });
  }

  async createOrSync(actor: AuthenticatedUser, dto: { periodStart: string; periodEnd: string }) {
    if (!dto.periodStart || !dto.periodEnd || dto.periodStart > dto.periodEnd) {
      throw new BadRequestException('Valid periodStart and periodEnd are required');
    }

    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!emp) throw new BadRequestException('Employee profile required to create a timesheet');

    const logs = await this.worklogModel.findAll({
      where: {
        organizationId: actor.organizationId,
        employeeId: emp.id,
        workDate: { [Op.between]: [dto.periodStart, dto.periodEnd] },
      },
    });
    const totalMinutes = logs.reduce((s, l) => s + l.durationMinutes, 0);
    const billableMinutes = logs.filter((l) => l.isBillable).reduce((s, l) => s + l.durationMinutes, 0);

    const existing = await this.timesheetModel.findOne({
      where: { organizationId: actor.organizationId, employeeId: emp.id, periodStart: dto.periodStart },
    });
    if (existing) {
      if (existing.status === 'approved') {
        throw new ForbiddenException('Approved timesheets cannot be modified');
      }
      await existing.update({ periodEnd: dto.periodEnd, totalMinutes, billableMinutes });
      return existing;
    }

    return this.timesheetModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      periodStart: dto.periodStart,
      periodEnd: dto.periodEnd,
      totalMinutes,
      billableMinutes,
      status: 'draft',
    } as Timesheet);
  }

  async submit(actor: AuthenticatedUser, id: string) {
    const ts = await this.timesheetModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [{ model: Employee }],
    });
    if (!ts) throw new NotFoundException('Timesheet not found');
    if (ts.status === 'approved') {
      throw new BadRequestException('Timesheet is already approved');
    }

    // Recalculate totals from real worklogs on submit
    const logs = await this.worklogModel.findAll({
      where: {
        organizationId: actor.organizationId,
        employeeId: ts.employeeId,
        workDate: { [Op.between]: [ts.periodStart, ts.periodEnd] },
      },
    });
    const totalMinutes = logs.reduce((s, l) => s + l.durationMinutes, 0);
    const billableMinutes = logs.filter((l) => l.isBillable).reduce((s, l) => s + l.durationMinutes, 0);

    await ts.update({
      totalMinutes,
      billableMinutes,
      status: 'submitted',
      submittedAt: new Date(),
    });
    return ts;
  }

  async review(
    actor: AuthenticatedUser,
    id: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string,
  ) {
    const ts = await this.timesheetModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [{ model: Employee }],
    });
    if (!ts) throw new NotFoundException('Timesheet not found');
    if (ts.status !== 'submitted') {
      throw new BadRequestException('Only submitted timesheets can be reviewed');
    }

    await ts.update({
      status: decision,
      reviewedBy: actor.userId,
      reviewedAt: new Date(),
      reviewNote: reviewNote ?? null,
    });

    if (ts.employee?.userId) {
      await this.notificationsService.create({
        organizationId: actor.organizationId,
        userId: ts.employee.userId,
        title: `Timesheet ${decision}`,
        message: `Your timesheet (${ts.periodStart} to ${ts.periodEnd}) was ${decision}.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
        type: decision === 'approved' ? 'success' : 'warning',
        link: '/time-tracking',
      });
    }

    return ts;
  }
}
