import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { Op } from 'sequelize';
import { AuditEvent, DataRetentionPolicy } from './models/audit-governance.model';
import { RequestUser } from '../../common/interfaces/request-user.interface';

const SENSITIVE_KEYS = ['password', 'token', 'secret', 'apiKey', 'encryptedApiKey', 'authorization', 'creditCard'];

function redactMetadata(meta?: Record<string, unknown> | null): Record<string, unknown> | null {
  if (!meta) return null;
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    const lower = k.toLowerCase();
    if (SENSITIVE_KEYS.some((s) => lower.includes(s.toLowerCase()))) {
      clean[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      clean[k] = redactMetadata(v as Record<string, unknown>);
    } else {
      clean[k] = v;
    }
  }
  return clean;
}

@Injectable()
export class AuditGovernanceService {
  constructor(
    @InjectModel(AuditEvent) private readonly auditModel: typeof AuditEvent,
    @InjectModel(DataRetentionPolicy) private readonly retentionModel: typeof DataRetentionPolicy,
  ) {}

  async record(params: {
    organizationId: string;
    userId?: string | null;
    eventType: string;
    entityType: string;
    entityId?: string | null;
    ipAddress?: string | null;
    correlationId?: string | null;
    summary: string;
    metadata?: Record<string, unknown> | null;
  }) {
    return this.auditModel.create({
      organizationId: params.organizationId,
      userId: params.userId || null,
      eventType: params.eventType,
      entityType: params.entityType,
      entityId: params.entityId || null,
      ipAddress: params.ipAddress || null,
      correlationId: params.correlationId || null,
      summary: params.summary,
      metadata: redactMetadata(params.metadata),
    } as unknown as AuditEvent);
  }

  async listEvents(
    user: RequestUser,
    query: { eventType?: string; entityType?: string; userId?: string; from?: string; to?: string; limit?: number },
  ) {
    const where: Record<string, any> = { organizationId: user.organizationId };
    if (query.eventType) where.eventType = query.eventType;
    if (query.entityType) where.entityType = query.entityType;
    if (query.userId) where.userId = query.userId;
    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) where.createdAt[Op.gte] = new Date(query.from);
      if (query.to) where.createdAt[Op.lte] = new Date(query.to);
    }
    return this.auditModel.findAll({
      where,
      order: [['createdAt', 'DESC']],
      limit: Math.min(Number(query.limit || 100), 500),
    });
  }

  async getEventById(user: RequestUser, id: string) {
    const row = await this.auditModel.findOne({ where: { id, organizationId: user.organizationId } });
    if (!row) throw new NotFoundException('Audit event not found');
    return row;
  }

  async getSummaryReport(user: RequestUser) {
    const events = await this.auditModel.findAll({
      where: { organizationId: user.organizationId },
      order: [['createdAt', 'DESC']],
      limit: 500,
    });
    const byType: Record<string, number> = {};
    for (const e of events) {
      byType[e.eventType] = (byType[e.eventType] || 0) + 1;
    }
    const policies = await this.retentionModel.findAll({ where: { organizationId: user.organizationId } });
    return {
      totalAuditedEvents: events.length,
      breakdownByEventType: byType,
      retentionPolicies: policies,
    };
  }

  async upsertRetentionPolicy(
    user: RequestUser,
    dto: { entityType: string; retentionDays: number; autoArchive?: boolean },
  ) {
    const [policy] = await this.retentionModel.findOrCreate({
      where: { organizationId: user.organizationId, entityType: dto.entityType },
      defaults: {
        organizationId: user.organizationId,
        entityType: dto.entityType,
        retentionDays: Math.max(30, Number(dto.retentionDays || 365)),
        autoArchive: dto.autoArchive !== false,
        createdBy: user.userId,
        updatedBy: user.userId,
      } as unknown as DataRetentionPolicy,
    });
    await policy.update({
      retentionDays: Math.max(30, Number(dto.retentionDays || policy.retentionDays)),
      autoArchive: dto.autoArchive !== undefined ? dto.autoArchive : policy.autoArchive,
      updatedBy: user.userId,
    });
    return policy;
  }
}
