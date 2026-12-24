import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Notification } from './models/notification.model';
import { RealtimeGateway } from '../../common/realtime/realtime.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification)
    private readonly notificationModel: typeof Notification,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  async create(input: {
    organizationId: string;
    userId: string;
    title: string;
    message: string;
    type?: 'info' | 'success' | 'warning' | 'danger';
    link?: string;
  }) {
    const notification = await this.notificationModel.create({
      organizationId: input.organizationId,
      userId: input.userId,
      title: input.title,
      message: input.message,
      type: input.type ?? 'info',
      link: input.link ?? null,
      isRead: false,
    } as Notification);

    this.realtimeGateway.emitToUser(input.userId, 'notification:new', notification);
    return notification;
  }

  async findForUser(organizationId: string, userId: string, limit = 20) {
    const items = await this.notificationModel.findAll({
      where: { organizationId, userId },
      order: [['createdAt', 'DESC']],
      limit,
    });
    const unreadCount = await this.notificationModel.count({
      where: { organizationId, userId, isRead: false },
    });
    return { items, unreadCount };
  }

  async markAsRead(organizationId: string, userId: string, id: string) {
    const notification = await this.notificationModel.findOne({
      where: { id, organizationId, userId },
    });
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }
    await notification.update({ isRead: true, readAt: new Date() });
    return notification;
  }

  async markAllAsRead(organizationId: string, userId: string) {
    await this.notificationModel.update(
      { isRead: true, readAt: new Date() },
      { where: { organizationId, userId, isRead: false } },
    );
    return { marked: true };
  }
}
