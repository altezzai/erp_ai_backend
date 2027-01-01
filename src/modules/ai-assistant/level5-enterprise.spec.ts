import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as crypto from 'crypto';
import { BranchesService } from '../branches/branches.service';
import { ClientPortalService } from '../client-portal/client-portal.service';
import { BillingService } from '../billing/billing.service';
import { IntegrationsService } from '../integrations/integrations.service';
import { AiAssistantService } from './ai-assistant.service';
import { AiProviderAdapter } from './ai-provider.adapter';
import { AuditGovernanceService } from '../audit-governance/audit-governance.service';
import { DocumentManagementService } from '../document-management/document-management.service';

describe('Level 5 Enterprise Security, Finance, Integrations & AI Controls', () => {
  const orgId = '11111111-1111-4111-8111-111111111111';
  const restrictedUser = {
    userId: 'user-1',
    email: 'emp@example.com',
    organizationId: orgId,
    roles: ['employee'],
    permissions: ['ai.use', 'documents.view'],
    isSuperAdmin: false,
    employeeId: 'emp-1',
  };

  it('enforces branch-level isolation for non-manager employees', async () => {
    const branchModel = { findOne: jest.fn().mockResolvedValue({ id: 'branch-2', organizationId: orgId }) };
    const branchMemberModel = { findOne: jest.fn().mockResolvedValue(null) };
    const employeeModel = { findOne: jest.fn().mockResolvedValue({ id: 'emp-1', primaryBranchId: 'branch-1' }) };
    const service = new BranchesService(
      branchModel as any,
      branchMemberModel as any,
      employeeModel as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await expect(service.assertBranchAccess(restrictedUser, 'branch-2')).rejects.toThrow(ForbiddenException);
  });

  it('blocks external client users from unassigned projects', async () => {
    const accessModel = { findOne: jest.fn().mockResolvedValue(null) };
    const service = new ClientPortalService(
      accessModel as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await expect(service.getClientProjectDetail(restrictedUser, 'proj-secret')).rejects.toThrow(ForbiddenException);
  });

  it('prevents edits to paid invoices and rejects duplicate payment refs', async () => {
    const invoiceModel = {
      findOne: jest
        .fn()
        .mockResolvedValueOnce({
          id: 'inv-1',
          organizationId: orgId,
          isFinalized: true,
          status: 'paid',
          balanceDue: 0,
          totalAmount: 1000,
          paidAmount: 1000,
        })
        .mockResolvedValueOnce({
          id: 'inv-1',
          organizationId: orgId,
          isFinalized: true,
          status: 'sent',
          balanceDue: 1000,
          totalAmount: 1000,
          paidAmount: 0,
        }),
    };
    const paymentModel = { findOne: jest.fn().mockResolvedValue({ id: 'pay-existing' }) };
    const service = new BillingService(
      invoiceModel as any,
      {} as any,
      paymentModel as any,
      {} as any,
      { record: jest.fn() } as any,
    );

    await expect(service.updateInvoice(restrictedUser, 'inv-1', { notes: 'tamper' })).rejects.toThrow(
      new BadRequestException('Paid invoices cannot be edited.'),
    );
    await expect(
      service.recordPayment(restrictedUser, 'inv-1', { amount: 500, transactionRef: 'TXN-DUP-1' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects invalid webhook signatures and auto-links valid PRs to ERP tasks idempotently', async () => {
    const webhookModel = {
      findOne: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'evt-1' }),
      create: jest.fn().mockResolvedValue({ id: 'evt-1' }),
    };
    const taskModel = {
      findOne: jest.fn().mockResolvedValue({ id: 'task-105', projectId: 'proj-1', taskKey: 'ALT-105' }),
    };
    const devLinkModel = { create: jest.fn().mockResolvedValue({ id: 'link-1', taskId: 'task-105' }) };
    const service = new IntegrationsService(
      {} as any,
      {} as any,
      webhookModel as any,
      devLinkModel as any,
      taskModel as any,
      { record: jest.fn() } as any,
    );

    const secret = 'whsec_test_123';
    const rawPayload = JSON.stringify({ ref: 'feature/ALT-105-auth' });

    await expect(
      service.ingestDeveloperWebhook({
        organizationId: orgId,
        provider: 'github',
        externalEventId: 'gh-1',
        eventType: 'pull_request',
        signature: 'sha256=invalid',
        secret,
        rawPayload,
        payload: { repository: 'acme/erp', ref: 'feature/ALT-105-auth' },
      }),
    ).rejects.toThrow(UnauthorizedException);

    const validSig = 'sha256=' + crypto.createHmac('sha256', secret).update(rawPayload).digest('hex');
    const first = await service.ingestDeveloperWebhook({
      organizationId: orgId,
      provider: 'github',
      externalEventId: 'gh-1',
      eventType: 'pull_request',
      signature: validSig,
      secret,
      rawPayload,
      payload: { repository: 'acme/erp', ref: 'feature/ALT-105-auth', title: 'Add JWT auth' },
    });
    expect(first.duplicate).toBe(false);
    expect(first.linkedTask?.taskId).toBe('task-105');

    const second = await service.ingestDeveloperWebhook({
      organizationId: orgId,
      provider: 'github',
      externalEventId: 'gh-1',
      eventType: 'pull_request',
      signature: validSig,
      secret,
      rawPayload,
      payload: { repository: 'acme/erp', ref: 'feature/ALT-105-auth' },
    });
    expect(second.duplicate).toBe(true);
  });

  it('enforces AI permission boundaries, private document protection, and task-draft confirmation', async () => {
    const convModel = { create: jest.fn().mockResolvedValue({ id: 'conv-1' }) };
    const msgModel = { create: jest.fn().mockImplementation(async (v) => v) };
    const usageModel = { create: jest.fn().mockResolvedValue({}) };
    const configModel = { findOne: jest.fn().mockResolvedValue(null) };
    const docModel = {
      findOne: jest.fn().mockResolvedValue({
        id: 'doc-private',
        organizationId: orgId,
        visibility: 'private',
        createdBy: 'another-user',
        contentText: 'Confidential',
      }),
    };
    const docService = new DocumentManagementService({} as any, {} as any, {} as any, {} as any, {} as any);

    const aiService = new AiAssistantService(
      configModel as any,
      convModel as any,
      msgModel as any,
      usageModel as any,
      {} as any,
      {} as any,
      {} as any,
      { findAll: jest.fn() } as any,
      {} as any,
      {} as any,
      docModel as any,
      docService,
      {} as any,
      new AiProviderAdapter(),
      { record: jest.fn() } as any,
    );

    const res = await aiService.chat(restrictedUser, { prompt: 'Show overdue invoices and revenue' });
    expect(res.message.content).toContain('Access Restricted');

    await expect(aiService.summarizeDocument(restrictedUser, 'doc-private')).rejects.toThrow(ForbiddenException);

    const draft = await aiService.draftTaskFromNaturalLanguage(restrictedUser, {
      prompt: 'Create a high priority backend task for API rate limiting',
    });
    expect(draft.requiresConfirmation).toBe(true);
    expect(draft.draft.priority).toBe('high');
  });

  it('redacts sensitive secrets before writing enterprise audit events', async () => {
    const auditModel = { create: jest.fn().mockImplementation(async (v) => v) };
    const auditService = new AuditGovernanceService(auditModel as any, {} as any);

    const record = await auditService.record({
      organizationId: orgId,
      userId: 'user-1',
      eventType: 'integration.connected',
      entityType: 'integration',
      summary: 'Connected provider',
      metadata: { provider: 'github', apiKey: 'sk-live-secret', nested: { password: 'p@ss' } },
    });

    expect((record.metadata as any).apiKey).toBe('[REDACTED]');
    expect((record.metadata as any).nested.password).toBe('[REDACTED]');
    expect((record.metadata as any).provider).toBe('github');
  });
});
