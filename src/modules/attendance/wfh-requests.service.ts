import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';
import { Department } from '../departments/models/department.model';
import { Employee } from '../employees/models/employee.model';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { Role } from '../roles/models/role.model';
import { User } from '../users/models/user.model';
import { CreateWfhRequestDto } from './dto/attendance.dto';
import { WfhRequest } from './models/wfh-request.model';

@Injectable()
export class WfhRequestsService {
  private readonly logger = new Logger(WfhRequestsService.name);

  constructor(
    @InjectModel(WfhRequest) private readonly wfhModel: typeof WfhRequest,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    @InjectModel(User) private readonly userModel: typeof User,
    private readonly mailService: MailService,
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService,
  ) {}

  getTodayIST(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private getFrontendBaseUrl(): string {
    const raw = this.configService.get<string>('FRONTEND_URL') ?? '';
    const primary = raw
      .split(',')
      .map((u) => u.trim())
      .find((u) => u.length > 0);
    return primary ? primary.replace(/\/+$/, '') : '';
  }

  private canManageWfh(actor: AuthenticatedUser): boolean {
    return (
      actor.isSuperAdmin ||
      actor.permissions.includes('attendance.manage') ||
      actor.permissions.includes('leave.approve')
    );
  }

  private calculateDays(startDate: string, endDate: string): number {
    if (startDate > endDate) {
      throw new BadRequestException('WFH startDate must be on or before endDate');
    }
    const start = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T00:00:00.000Z`);
    return Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
  }

  async create(actor: AuthenticatedUser, dto: CreateWfhRequestDto) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
      include: [{ model: Department, attributes: ['id', 'name'] }],
    });
    if (!emp) {
      throw new BadRequestException('Employee profile not linked to your account');
    }

    const totalDays = this.calculateDays(dto.startDate, dto.endDate);
    const created = await this.wfhModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      startDate: dto.startDate,
      endDate: dto.endDate,
      totalDays,
      reason: dto.reason.trim(),
      status: 'pending',
    } as WfhRequest);

    // Email Super Admin / Org Admin / HR Admin users (never fail submission if SMTP fails)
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
      const reviewUrl = `${this.getFrontendBaseUrl()}/attendance?tab=wfh`;
      const employeeName = `${emp.firstName} ${emp.lastName}`.trim() || emp.email;

      for (const admin of adminUsers) {
        const email = admin.email?.toLowerCase().trim();
        if (
          !email ||
          admin.id === actor.userId ||
          email === requesterEmail ||
          seenEmails.has(email)
        ) {
          continue;
        }
        seenEmails.add(email);
        const recipientName = `${admin.firstName ?? ''} ${admin.lastName ?? ''}`.trim() || undefined;
        await this.mailService.sendWfhRequestSubmittedEmail({
          to: email,
          recipientName,
          employeeName,
          employeeCode: emp.employeeCode,
          departmentName: emp.department?.name ?? null,
          startDate: dto.startDate,
          endDate: dto.endDate,
          totalDays,
          reason: dto.reason.trim(),
          reviewUrl,
        });
      }
    } catch (err) {
      this.logger.error(`Failed to send WFH request notification emails: ${(err as Error).message}`);
    }

    return created;
  }

  async findAll(actor: AuthenticatedUser, query: { status?: string; employeeId?: string }) {
    const where: Record<string, unknown> = { organizationId: actor.organizationId };
    if (this.canManageWfh(actor)) {
      if (query.employeeId) where.employeeId = query.employeeId;
    } else {
      const emp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
        attributes: ['id'],
      });
      if (!emp) return [];
      where.employeeId = emp.id;
    }
    if (query.status) where.status = query.status;

    return this.wfhModel.findAll({
      where,
      include: [
        {
          model: Employee,
          as: 'employee',
          attributes: ['id', 'employeeCode', 'firstName', 'lastName', 'email', 'profilePhotoUrl', 'workPolicy'],
          include: [{ model: Department, attributes: ['id', 'name'] }],
        },
        {
          model: User,
          as: 'reviewer',
          attributes: ['id', 'firstName', 'lastName', 'email'],
        },
      ],
      order: [['createdAt', 'DESC']],
      limit: 100,
    });
  }

  async getTodayStatus(actor: AuthenticatedUser) {
    const emp = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
      attributes: ['id'],
    });
    if (!emp) {
      return { hasApprovedWfhToday: false, request: null };
    }
    const todayIST = this.getTodayIST();
    const request = await this.wfhModel.findOne({
      where: {
        organizationId: actor.organizationId,
        employeeId: emp.id,
        status: 'approved',
        startDate: { [Op.lte]: todayIST },
        endDate: { [Op.gte]: todayIST },
      },
      order: [['createdAt', 'DESC']],
    });

    return {
      hasApprovedWfhToday: Boolean(request),
      request: request ?? null,
    };
  }

  async review(
    actor: AuthenticatedUser,
    id: string,
    decision: 'approved' | 'rejected',
    reviewNote?: string,
  ) {
    if (!this.canManageWfh(actor)) {
      throw new ForbiddenException(
        'Insufficient permissions. Required: attendance.manage or leave.approve',
      );
    }

    const req = await this.wfhModel.findOne({
      where: { id, organizationId: actor.organizationId },
      include: [{ model: Employee, as: 'employee' }],
    });
    if (!req) throw new NotFoundException('WFH request not found');
    if (req.status !== 'pending') {
      throw new BadRequestException('WFH request has already been processed');
    }

    await req.update({
      status: decision,
      reviewedBy: actor.userId,
      reviewedAt: new Date(),
      reviewNote: reviewNote ?? null,
    });

    if (req.employee?.userId) {
      try {
        await this.notificationsService.create({
          organizationId: actor.organizationId,
          userId: req.employee.userId,
          title: `WFH request ${decision}`,
          message: `Your WFH request (${req.startDate} to ${req.endDate}) was ${decision}.`,
          type: decision === 'approved' ? 'success' : 'warning',
          link: '/attendance?tab=wfh',
        });
      } catch (err) {
        this.logger.warn(`Failed to create WFH notification: ${(err as Error).message}`);
      }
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

        await this.mailService.sendWfhDecisionEmail({
          to: req.employee.email,
          employeeName,
          startDate: req.startDate,
          endDate: req.endDate,
          totalDays: req.totalDays,
          decision,
          reviewerName,
          reviewNote: reviewNote ?? null,
          portalUrl: `${this.getFrontendBaseUrl()}/attendance?tab=wfh`,
        });
      } catch (err) {
        this.logger.error(
          `Failed to send WFH decision email to ${req.employee.email}: ${(err as Error).message}`,
        );
      }
    }

    return req;
  }
}
