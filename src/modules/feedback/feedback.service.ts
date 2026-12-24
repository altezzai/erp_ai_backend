import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { EmployeeFeedback, OneToOneMeeting } from './models/feedback.model';
import { Employee } from '../employees/models/employee.model';
import { User } from '../users/models/user.model';
import { NotificationsService } from '../notifications/notifications.service';
import { AuthenticatedUser } from '../../common/interfaces/auth-user.interface';

@Injectable()
export class FeedbackService {
  constructor(
    @InjectModel(OneToOneMeeting) private readonly meetingModel: typeof OneToOneMeeting,
    @InjectModel(EmployeeFeedback) private readonly feedbackModel: typeof EmployeeFeedback,
    @InjectModel(Employee) private readonly employeeModel: typeof Employee,
    private readonly notificationsService: NotificationsService,
  ) {}

  private canViewPrivate(actor: AuthenticatedUser): boolean {
    return actor.isSuperAdmin || actor.permissions.includes('feedback.manage');
  }

  async findMeetings(actor: AuthenticatedUser, employeeId?: string) {
    const canManage = this.canViewPrivate(actor);
    const where: Record<string, unknown> = { organizationId: actor.organizationId };

    if (!canManage) {
      const myEmp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
      });
      if (!myEmp) return [];
      where[Op.or as unknown as string] = [
        { employeeId: myEmp.id },
        { managerEmployeeId: myEmp.id },
      ];
    } else if (employeeId) {
      where.employeeId = employeeId;
    }

    const rows = await this.meetingModel.findAll({
      where,
      include: [
        { model: Employee, as: 'employee', attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'] },
        { model: Employee, as: 'manager', attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'] },
      ],
      order: [['scheduledAt', 'DESC']],
    });

    // Strict confidentiality: never expose privateManagerNotes to general employees
    return rows.map((m) => {
      const json = m.toJSON() as unknown as Record<string, unknown>;
      if (!canManage) {
        delete json.privateManagerNotes;
      }
      return json;
    });
  }

  async createMeeting(
    actor: AuthenticatedUser,
    dto: {
      employeeId: string;
      scheduledAt: string;
      agenda?: string;
      discussionNotes?: string;
      privateManagerNotes?: string;
      followUpDate?: string;
    },
  ) {
    const mgr = await this.employeeModel.findOne({
      where: { organizationId: actor.organizationId, userId: actor.userId },
    });
    if (!mgr) throw new BadRequestException('Manager employee profile required');

    const emp = await this.employeeModel.findOne({
      where: { id: dto.employeeId, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    const meeting = await this.meetingModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      managerEmployeeId: mgr.id,
      scheduledAt: new Date(dto.scheduledAt),
      agenda: dto.agenda ?? null,
      discussionNotes: dto.discussionNotes ?? null,
      privateManagerNotes: dto.privateManagerNotes ?? null,
      actionItems: [],
      followUpDate: dto.followUpDate ?? null,
      status: 'scheduled',
      createdBy: actor.userId,
    } as unknown as OneToOneMeeting);

    if (emp.userId && emp.userId !== actor.userId) {
      await this.notificationsService.create({
        organizationId: actor.organizationId,
        userId: emp.userId,
        title: '1:1 Meeting Scheduled',
        message: `${mgr.firstName} scheduled a 1:1 meeting with you on ${new Date(dto.scheduledAt).toLocaleDateString()}.`,
        type: 'info',
        link: '/meetings',
      });
    }

    return meeting;
  }

  async updateMeeting(
    actor: AuthenticatedUser,
    id: string,
    dto: {
      discussionNotes?: string;
      privateManagerNotes?: string;
      status?: 'scheduled' | 'completed' | 'follow_up_required' | 'cancelled';
      actionItems?: Array<{ title: string; done: boolean }>;
    },
  ) {
    const meeting = await this.meetingModel.findOne({
      where: { id, organizationId: actor.organizationId },
    });
    if (!meeting) throw new NotFoundException('Meeting not found');
    await meeting.update(dto);
    return meeting;
  }

  async findFeedback(actor: AuthenticatedUser, employeeId?: string) {
    const canManage = this.canViewPrivate(actor);
    const where: Record<string, unknown> = { organizationId: actor.organizationId };

    if (!canManage) {
      const myEmp = await this.employeeModel.findOne({
        where: { organizationId: actor.organizationId, userId: actor.userId },
      });
      if (!myEmp) return [];
      where.employeeId = myEmp.id;
      where.isPrivate = false;
    } else if (employeeId) {
      where.employeeId = employeeId;
    }

    return this.feedbackModel.findAll({
      where,
      include: [
        { model: Employee, attributes: ['id', 'firstName', 'lastName', 'profilePhotoUrl'] },
        { model: User, as: 'author', attributes: ['id', 'firstName', 'lastName'] },
      ],
      order: [['createdAt', 'DESC']],
    });
  }

  async addFeedback(
    actor: AuthenticatedUser,
    dto: { employeeId: string; category?: string; content: string; isPrivate?: boolean },
  ) {
    const emp = await this.employeeModel.findOne({
      where: { id: dto.employeeId, organizationId: actor.organizationId },
    });
    if (!emp) throw new NotFoundException('Employee not found');

    return this.feedbackModel.create({
      organizationId: actor.organizationId,
      employeeId: emp.id,
      authorUserId: actor.userId,
      category: dto.category || 'Work Quality',
      content: dto.content.trim(),
      isPrivate: dto.isPrivate ?? false,
    } as EmployeeFeedback);
  }
}
