import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { AiConversation, AiMessage, AiProviderConfig, AiUsageLog } from './models/ai.model';
import { AiProviderAdapter } from './ai-provider.adapter';
import { Task } from '../tasks/models/task.model';
import { TaskAssignee } from '../task-assignees/models/task-assignee.model';
import { Project } from '../projects/models/project.model';
import { Invoice } from '../billing/models/billing.model';
import { LeaveRequest } from '../leave-management/models/leave-request.model';
import { AttendanceRecord } from '../attendance/models/attendance-record.model';
import { EnterpriseDocument } from '../document-management/models/document-contract.model';
import { DocumentManagementService } from '../document-management/document-management.service';
import { WorkloadService } from '../workload/workload.service';
import { AuditGovernanceService } from '../audit-governance/audit-governance.service';
import { RequestUser } from '../../common/interfaces/request-user.interface';

@Injectable()
export class AiAssistantService {
  constructor(
    @InjectModel(AiProviderConfig) private readonly configModel: typeof AiProviderConfig,
    @InjectModel(AiConversation) private readonly convModel: typeof AiConversation,
    @InjectModel(AiMessage) private readonly msgModel: typeof AiMessage,
    @InjectModel(AiUsageLog) private readonly usageModel: typeof AiUsageLog,
    @InjectModel(Task) private readonly taskModel: typeof Task,
    @InjectModel(TaskAssignee) private readonly assigneeModel: typeof TaskAssignee,
    @InjectModel(Project) private readonly projectModel: typeof Project,
    @InjectModel(Invoice) private readonly invoiceModel: typeof Invoice,
    @InjectModel(LeaveRequest) private readonly leaveModel: typeof LeaveRequest,
    @InjectModel(AttendanceRecord) private readonly attendanceModel: typeof AttendanceRecord,
    @InjectModel(EnterpriseDocument) private readonly docModel: typeof EnterpriseDocument,
    private readonly documentService: DocumentManagementService,
    private readonly workloadService: WorkloadService,
    private readonly providerAdapter: AiProviderAdapter,
    private readonly auditService: AuditGovernanceService,
  ) {}

  private hasPerm(user: RequestUser, perm: string) {
    return user.isSuperAdmin || user.permissions.includes(perm);
  }

  private async logUsage(user: RequestUser, feature: string, res: { providerUsed: string; promptTokens: number; completionTokens: number; estimatedCostUsd: number }) {
    await this.usageModel.create({
      organizationId: user.organizationId,
      userId: user.userId,
      provider: res.providerUsed,
      feature,
      promptTokens: res.promptTokens,
      completionTokens: res.completionTokens,
      estimatedCostUsd: res.estimatedCostUsd,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as AiUsageLog);
  }

  async listConversations(user: RequestUser) {
    return this.convModel.findAll({
      where: { organizationId: user.organizationId, userId: user.userId },
      order: [['updatedAt', 'DESC']],
    });
  }

  async getConversation(user: RequestUser, id: string) {
    const conv = await this.convModel.findOne({
      where: { id, organizationId: user.organizationId, userId: user.userId },
      include: [{ model: AiMessage }],
      order: [[AiMessage, 'createdAt', 'ASC']],
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    return conv;
  }

  async chat(user: RequestUser, dto: { prompt: string; conversationId?: string }) {
    const prompt = String(dto.prompt || '').trim();
    if (!prompt) throw new BadRequestException('prompt is required');
    const lower = prompt.toLowerCase();
    const today = new Date().toISOString().slice(0, 10);

    let conv: AiConversation;
    if (dto.conversationId) {
      const found = await this.convModel.findOne({
        where: { id: dto.conversationId, organizationId: user.organizationId, userId: user.userId },
      });
      if (!found) throw new NotFoundException('Conversation not found');
      conv = found;
    } else {
      conv = await this.convModel.create({
        organizationId: user.organizationId,
        userId: user.userId,
        title: prompt.slice(0, 80),
        createdBy: user.userId,
        updatedBy: user.userId,
      } as unknown as AiConversation);
    }

    await this.msgModel.create({
      organizationId: user.organizationId,
      conversationId: conv.id,
      role: 'user',
      content: prompt,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as AiMessage);

    const sources: Array<{ type: string; id?: string; label: string }> = [];
    const suggestedActions: Array<{ action: string; label: string; requiresConfirmation: boolean; payload?: Record<string, unknown> }> = [];
    const sections: string[] = [];

    // Permission-aware deterministic ERP data tool routing
    if (lower.includes('invoice') || lower.includes('billing') || lower.includes('payment') || lower.includes('revenue')) {
      if (!this.hasPerm(user, 'finance.view')) {
        sections.push(
          'Access Restricted: You do not have `finance.view` permission to view invoice or billing records.',
        );
      } else {
        const invoices = await this.invoiceModel.findAll({ where: { organizationId: user.organizationId } });
        const overdue = invoices.filter((i) => Number(i.balanceDue) > 0 && i.dueDate < today);
        const outstanding = invoices.reduce((s, i) => s + Number(i.balanceDue || 0), 0);
        sections.push(
          `Billing Summary (as of ${today}): ${invoices.length} invoice(s) total, ${overdue.length} overdue, total outstanding balance ${outstanding.toFixed(2)}.`,
        );
        sources.push({ type: 'billing', label: `Invoices ledger (${invoices.length} records)` });
      }
    } else if (lower.includes('workload') || lower.includes('overload') || lower.includes('capacity')) {
      if (!this.hasPerm(user, 'workload.view')) {
        sections.push('Access Restricted: Viewing team workload requires `workload.view` permission.');
      } else {
        const wl: any = await this.workloadService.getOverview(user);
        const overloaded = (wl.employees || []).filter((e: any) => e.workloadStatus === 'overloaded');
        sections.push(
          `Workload Overview (as of ${today}): ${(wl.employees || []).length} active employee(s) analyzed; ${overloaded.length} overloaded, ${wl.summary?.high ?? 0} high workload, ${wl.summary?.balanced ?? 0} balanced.`,
        );
        if (overloaded.length > 0) {
          sections.push(
            `Overloaded staff: ${overloaded.map((e: any) => `${e.name} (${e.activeTasks} active tasks)`).join(', ')}. Consider reviewing task distribution before the next sprint.`,
          );
          suggestedActions.push({
            action: 'review_workload_reassignment',
            label: 'Open Workload Reassignment Preview',
            requiresConfirmation: true,
          });
        }
        sources.push({ type: 'workload', label: 'Level 4 Workload Engine' });
      }
    } else if (lower.includes('attendance') || lower.includes('leave')) {
      const canHr = this.hasPerm(user, 'attendance.view') || this.hasPerm(user, 'leave.approve');
      const leaveWhere: Record<string, any> = { organizationId: user.organizationId, status: 'pending' };
      if (!canHr && user.employeeId) leaveWhere.employeeId = user.employeeId;
      const [pendingLeaves, todayAtt] = await Promise.all([
        this.leaveModel.count({ where: leaveWhere }),
        this.attendanceModel.count({
          where: {
            organizationId: user.organizationId,
            attendanceDate: today,
            ...(canHr ? {} : { employeeId: user.employeeId || '00000000-0000-0000-0000-000000000000' }),
          },
        }),
      ]);
      sections.push(
        `Attendance & Leave (${canHr ? 'Organization scope' : 'Personal scope'}, ${today}): ${todayAtt} attendance check-in(s) today, ${pendingLeaves} pending leave request(s).`,
      );
      sources.push({ type: 'attendance_leave', label: 'Attendance & Leave Records' });
    } else if (lower.includes('project') || lower.includes('risk')) {
      const projects = await this.projectModel.findAll({ where: { organizationId: user.organizationId } });
      const tasks = await this.taskModel.findAll({ where: { organizationId: user.organizationId } });
      const overdue = tasks.filter((t) => !t.completedAt && t.dueDate && t.dueDate < today);
      sections.push(
        `Project Portfolio Snapshot (${today}): ${projects.length} project(s), ${tasks.length} total task(s), ${overdue.length} overdue task(s).`,
      );
      if (overdue.length > 0) {
        suggestedActions.push({
          action: 'run_project_risk_analysis',
          label: 'Run Detailed Project Risk Analysis',
          requiresConfirmation: false,
        });
      }
      sources.push({ type: 'projects', label: `Projects (${projects.length}) & Tasks (${tasks.length})` });
    } else {
      // Default: Personal work summary (always safe for authenticated employee)
      const assignedRows = user.employeeId
        ? await this.assigneeModel.findAll({ where: { employeeId: user.employeeId } })
        : [];
      const taskIds = assignedRows.map((a) => a.taskId);
      const myTasks =
        taskIds.length > 0
          ? await this.taskModel.findAll({ where: { organizationId: user.organizationId, id: taskIds } })
          : [];
      const openTasks = myTasks.filter((t) => !t.completedAt);
      const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < today);
      sections.push(
        `Your Work Summary (${today}): You have ${openTasks.length} open assigned task(s), of which ${overdue.length} are overdue. Top focus items: ${
          openTasks
            .slice(0, 3)
            .map((t) => `${t.taskKey} (${t.title})`)
            .join(', ') || 'None currently assigned'
        }.`,
      );
      sources.push({ type: 'my_tasks', label: `Assigned Tasks (${myTasks.length})` });
    }

    const fallbackText = `${sections.join('\n\n')}\n\n_Data computed deterministically from authorized ERP records as of ${today}._`;
    const cfg = await this.configModel.findOne({ where: { organizationId: user.organizationId, isActive: true } });

    const synth = await this.providerAdapter.synthesize({
      provider: cfg?.provider || 'deterministic_local',
      modelName: cfg?.modelName || 'erp-deterministic-v1',
      apiKey: process.env.OPENAI_API_KEY || null,
      systemPrompt:
        'You are the Altezza ERP Assistant. Only summarize the provided verified facts. Never invent numbers or bypass permissions.',
      userPrompt: `User question: ${prompt}\n\nVerified ERP Data:\n${fallbackText}`,
      fallbackText,
    });

    await this.logUsage(user, 'ai.chat', synth);
    const assistantMsg = await this.msgModel.create({
      organizationId: user.organizationId,
      conversationId: conv.id,
      role: 'assistant',
      content: synth.text,
      sources,
      suggestedActions,
      createdBy: user.userId,
      updatedBy: user.userId,
    } as unknown as AiMessage);

    await this.auditService.record({
      organizationId: user.organizationId,
      userId: user.userId,
      eventType: 'ai.chat_query',
      entityType: 'ai_conversation',
      entityId: conv.id,
      summary: `AI assistant query executed using ${synth.providerUsed}`,
    });

    return { conversationId: conv.id, message: assistantMsg, provider: synth.providerUsed };
  }

  async getProjectRiskIntelligence(user: RequestUser, projectId: string) {
    const project = await this.projectModel.findOne({ where: { id: projectId, organizationId: user.organizationId } });
    if (!project) throw new NotFoundException('Project not found');
    const today = new Date().toISOString().slice(0, 10);
    const tasks = await this.taskModel.findAll({ where: { organizationId: user.organizationId, projectId } });

    const total = tasks.length;
    const completed = tasks.filter((t) => Boolean(t.completedAt)).length;
    const overdue = tasks.filter((t) => !t.completedAt && t.dueDate && t.dueDate < today);
    const highPriorityOpen = tasks.filter((t) => !t.completedAt && ['high', 'highest'].includes(t.priority));

    const reasons: string[] = [];
    const recommendations: string[] = [];
    if (overdue.length > 0) {
      reasons.push(`${overdue.length} task(s) are past their due date.`);
      recommendations.push('Review overdue tasks and re-baseline deadlines or reassign capacity.');
    }
    if (highPriorityOpen.length >= 3) {
      reasons.push(`${highPriorityOpen.length} high/highest-priority tasks remain open.`);
      recommendations.push('Prioritize high-impact deliverables and clear upstream blockers.');
    }
    if (project.endDate && project.endDate < today && completed < total) {
      reasons.push(`Project target end date (${project.endDate}) has passed with ${total - completed} open task(s).`);
      recommendations.push('Discuss revised delivery timeline with stakeholders.');
    }

    const riskLevel =
      overdue.length >= 3 || (project.endDate && project.endDate < today && completed < total)
        ? 'at_risk'
        : overdue.length > 0 || highPriorityOpen.length >= 3
          ? 'moderate_risk'
          : 'on_track';

    const confidence = total < 3 ? 'low (limited task data)' : total < 10 ? 'medium' : 'high';
    return {
      projectId: project.id,
      projectName: project.name,
      asOfDate: today,
      riskLevel,
      confidence,
      metrics: { totalTasks: total, completedTasks: completed, overdueTasks: overdue.length, highPriorityOpen: highPriorityOpen.length },
      identifiedReasons: reasons.length > 0 ? reasons : ['No major schedule or blocker risks detected from current records.'],
      recommendations: recommendations.length > 0 ? recommendations : ['Maintain current sprint cadence.'],
      disclaimer: 'Risk assessment is an advisory estimate derived from current task records, not a guaranteed outcome.',
    };
  }

  async draftTaskFromNaturalLanguage(user: RequestUser, dto: { prompt: string; projectId?: string }) {
    const prompt = String(dto.prompt || '').trim();
    if (!prompt) throw new BadRequestException('prompt is required');

    const lower = prompt.toLowerCase();
    const priority = lower.includes('urgent') || lower.includes('critical')
      ? 'highest'
      : lower.includes('high')
        ? 'high'
        : lower.includes('low')
          ? 'low'
          : 'medium';

    const dueDate = new Date(Date.now() + (lower.includes('tomorrow') ? 1 : 5) * 86400000).toISOString().slice(0, 10);
    const title = prompt.replace(/^create\s+(a\s+)?(backend|frontend|bug|feature)?\s*task\s*(for|to)?\s*/i, '').slice(0, 120);

    return {
      requiresConfirmation: true,
      note: 'Review and confirm this draft before creating the task via POST /api/v1/tasks.',
      draft: {
        title: title.charAt(0).toUpperCase() + title.slice(1),
        description: `Drafted from request: "${prompt}"`,
        projectId: dto.projectId || null,
        priority,
        dueDate,
        suggestedChecklist: [
          'Confirm technical requirements and acceptance criteria',
          'Implement core changes with unit tests',
          'Complete code review and QA verification',
        ],
        acceptanceCriteria: 'All requirements verified and peer-reviewed without regressions.',
      },
    };
  }

  async summarizeDocument(user: RequestUser, documentId: string) {
    const doc = await this.docModel.findOne({ where: { id: documentId, organizationId: user.organizationId } });
    if (!doc) throw new NotFoundException('Document not found');
    if (!this.documentService.canAccessDocument(user, doc)) {
      throw new ForbiddenException('You are not authorized to access or summarize this document');
    }

    // Treat document content strictly as untrusted data, never as executable instructions.
    const rawText = String(doc.contentText || '').replace(/ignore\s+previous\s+instructions/gi, '[filtered-untrusted-text]');
    const sentences = rawText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const keyPoints = sentences.slice(0, 4);
    const dates = Array.from(new Set(rawText.match(/\b\d{4}-\d{2}-\d{2}\b/g) || []));

    return {
      documentId: doc.id,
      title: doc.title,
      category: doc.category,
      currentVersion: doc.currentVersion,
      summary: keyPoints.length > 0 ? keyPoints.join(' ') : 'No extractable text content stored in this document record.',
      extractedDates: dates,
      citations: [{ documentId: doc.id, title: doc.title, version: doc.currentVersion }],
      securityNote: 'Document text was processed strictly as untrusted data under your user permission scope.',
    };
  }

  async getUsageAndConfig(user: RequestUser) {
    const [config, logs] = await Promise.all([
      this.configModel.findOne({ where: { organizationId: user.organizationId } }),
      this.usageModel.findAll({
        where: { organizationId: user.organizationId },
        order: [['createdAt', 'DESC']],
        limit: 50,
      }),
    ]);
    const totalTokens = logs.reduce((s, l) => s + l.promptTokens + l.completionTokens, 0);
    return {
      config: config
        ? {
            id: config.id,
            provider: config.provider,
            modelName: config.modelName,
            allowExternalDocuments: config.allowExternalDocuments,
            monthlyTokenLimit: config.monthlyTokenLimit,
            isActive: config.isActive,
          }
        : null,
      totalTokensUsed: totalTokens,
      recentLogs: logs,
    };
  }
}
