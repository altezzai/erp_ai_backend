import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import * as crypto from 'crypto';

/**
 * Authenticated Socket.IO gateway for Level 3+ real-time Kanban/Scrum boards,
 * sprint updates, worklog timers, and notifications.
 */
@WebSocketGateway({
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
  },
  namespace: '/realtime',
})
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Server;

  private verifyAccessToken(token?: string): { sub: string; organizationId: string } | null {
    if (!token) return null;
    try {
      const parts = token.split('.');
      if (parts.length !== 3) return null;
      const secret = process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me';
      const signature = crypto
        .createHmac('sha256', secret)
        .update(`${parts[0]}.${parts[1]}`)
        .digest('base64url');
      if (signature !== parts[2]) return null;
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
        sub: string;
        organizationId: string;
        exp?: number;
      };
      if (payload.exp && payload.exp * 1000 < Date.now()) return null;
      return { sub: payload.sub, organizationId: payload.organizationId };
    } catch {
      return null;
    }
  }

  handleConnection(client: Socket) {
    const rawToken =
      (client.handshake.auth?.token as string | undefined) ||
      (client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '') ?? undefined);
    const verified = this.verifyAccessToken(rawToken);

    if (!verified) {
      this.logger.warn(`Unauthorized realtime socket rejected: ${client.id}`);
      client.disconnect(true);
      return;
    }

    client.data.userId = verified.sub;
    client.data.organizationId = verified.organizationId;
    void client.join(`org:${verified.organizationId}`);
    void client.join(`user:${verified.sub}`);
    this.logger.debug(`Realtime client authenticated: ${client.id} (org ${verified.organizationId})`);
  }

  handleDisconnect(client: Socket) {
    this.logger.debug(`Realtime client disconnected: ${client.id}`);
  }

  @SubscribeMessage('board:join')
  handleJoinBoard(@ConnectedSocket() client: Socket, @MessageBody() data: { boardId: string }) {
    const orgId = client.data.organizationId as string | undefined;
    if (!orgId || !data?.boardId) return { joined: false };
    void client.join(`board:${orgId}:${data.boardId}`);
    return { joined: true, boardId: data.boardId };
  }

  @SubscribeMessage('board:leave')
  handleLeaveBoard(@ConnectedSocket() client: Socket, @MessageBody() data: { boardId: string }) {
    const orgId = client.data.organizationId as string | undefined;
    if (!orgId || !data?.boardId) return { left: false };
    void client.leave(`board:${orgId}:${data.boardId}`);
    return { left: true };
  }

  emitToOrganization(organizationId: string, event: string, payload: unknown) {
    this.server?.to(`org:${organizationId}`).emit(event, payload);
  }

  emitToUser(userId: string, event: string, payload: unknown) {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  emitToBoard(organizationId: string, boardId: string, event: string, payload: unknown) {
    this.server?.to(`board:${organizationId}:${boardId}`).emit(event, payload);
  }
}
