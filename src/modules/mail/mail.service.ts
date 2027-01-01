import { Inject, Injectable, Logger } from '@nestjs/common';
import { EMAIL_PROVIDER, EmailProvider } from './providers/email-provider.interface';

export interface MailSendResult {
  sent: boolean;
  error?: string;
}

export interface SendInvitationEmailInput {
  to: string;
  employeeName?: string;
  organizationName?: string;
  activationUrl: string;
  expiresInHours?: number;
}

export interface SendPasswordResetEmailInput {
  to: string;
  resetUrl: string;
}

export interface SendTaskReminderEmailInput {
  to: string;
  assigneeName?: string;
  taskKey: string;
  taskTitle: string;
  projectName?: string;
  dueDate?: string | null;
  priority?: string;
  taskUrl: string;
  reminderType: 'manual' | 'due_today';
  senderName?: string;
  customMessage?: string | null;
}

export interface SendLeaveRequestSubmittedEmailInput {
  to: string;
  recipientName?: string;
  employeeName: string;
  employeeCode?: string | null;
  departmentName?: string | null;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  isHalfDay?: boolean;
  reason: string;
  reviewUrl: string;
}

export interface SendLeaveDecisionEmailInput {
  to: string;
  employeeName?: string;
  leaveTypeName: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  isHalfDay?: boolean;
  decision: 'approved' | 'rejected';
  reviewerName?: string;
  reviewNote?: string | null;
  portalUrl: string;
}

export interface SendWfhRequestSubmittedEmailInput {
  to: string;
  recipientName?: string;
  employeeName: string;
  employeeCode?: string | null;
  departmentName?: string | null;
  startDate: string;
  endDate: string;
  totalDays: number;
  reason: string;
  reviewUrl: string;
}

export interface SendWfhDecisionEmailInput {
  to: string;
  employeeName?: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  decision: 'approved' | 'rejected';
  reviewerName?: string;
  reviewNote?: string | null;
  portalUrl: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @Inject(EMAIL_PROVIDER) private readonly emailProvider: EmailProvider,
  ) {}

  private escapeHtml(value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async sendInvitationEmail(input: SendInvitationEmailInput): Promise<MailSendResult> {
    const orgName = input.organizationName?.trim() || 'your organization';
    const recipientGreeting = input.employeeName?.trim()
      ? `Hi ${input.employeeName.trim()},`
      : 'Hi,';
    const expiresInHours = input.expiresInHours ?? 72;

    const subject = `You're invited to join ${orgName}`;
    const text = [
      recipientGreeting,
      '',
      `You have been invited to join ${orgName}.`,
      '',
      'Activate your account and set your password using the link below:',
      input.activationUrl,
      '',
      `This invitation link will expire in ${expiresInHours} hours.`,
      '',
      'If you were not expecting this invitation, you can safely ignore this email.',
    ].join('\n');

    const safeGreeting = this.escapeHtml(recipientGreeting);
    const safeOrgName = this.escapeHtml(orgName);
    const safeUrl = this.escapeHtml(input.activationUrl);

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
        <h2 style="margin: 0 0 16px; color: #111827;">Welcome to ${safeOrgName}</h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">${safeGreeting}</p>
        <p style="margin: 0 0 20px; line-height: 1.5;">
          You have been invited to join <strong>${safeOrgName}</strong>. Click the button below to activate your account and set your password.
        </p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">
            Activate Account
          </a>
        </p>
        <p style="margin: 0 0 12px; font-size: 13px; color: #4b5563; line-height: 1.5;">
          Or copy and paste this link into your browser:<br />
          <a href="${safeUrl}" style="color: #2563eb; word-break: break-all;">${safeUrl}</a>
        </p>
        <p style="margin: 16px 0 0; font-size: 12px; color: #6b7280;">
          This invitation link expires in ${expiresInHours} hours. If you weren't expecting this email, you can safely ignore it.
        </p>
      </div>
    `.trim();

    return this.dispatch({
      to: input.to,
      subject,
      html,
      text,
    });
  }

  async sendPasswordResetEmail(input: SendPasswordResetEmailInput): Promise<MailSendResult> {
    const subject = 'Reset your password';
    const text = [
      'Hi,',
      '',
      'We received a request to reset your password.',
      '',
      'Use the link below to choose a new password:',
      input.resetUrl,
      '',
      'This link will expire in 1 hour.',
      '',
      'If you did not request a password reset, you can safely ignore this email.',
    ].join('\n');

    const safeUrl = this.escapeHtml(input.resetUrl);

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
        <h2 style="margin: 0 0 16px; color: #111827;">Password Reset Request</h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">Hi,</p>
        <p style="margin: 0 0 20px; line-height: 1.5;">
          We received a request to reset your password. Click the button below to choose a new one.
        </p>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">
            Reset Password
          </a>
        </p>
        <p style="margin: 0 0 12px; font-size: 13px; color: #4b5563; line-height: 1.5;">
          Or copy and paste this link into your browser:<br />
          <a href="${safeUrl}" style="color: #2563eb; word-break: break-all;">${safeUrl}</a>
        </p>
        <p style="margin: 16px 0 0; font-size: 12px; color: #6b7280;">
          This link expires in 1 hour. If you did not request a password reset, you can safely ignore this email.
        </p>
      </div>
    `.trim();

    return this.dispatch({
      to: input.to,
      subject,
      html,
      text,
    });
  }

  async sendTaskReminderEmail(input: SendTaskReminderEmailInput): Promise<MailSendResult> {
    const isDueToday = input.reminderType === 'due_today';
    const greeting = input.assigneeName?.trim() ? `Hi ${input.assigneeName.trim()},` : 'Hi,';
    const subject = isDueToday
      ? `Reminder: [${input.taskKey}] ${input.taskTitle} is due today`
      : `Task Reminder: [${input.taskKey}] ${input.taskTitle}`;

    const introLine = isDueToday
      ? `This is an automatic reminder that your assigned task [${input.taskKey}] "${input.taskTitle}" is due today${input.dueDate ? ` (${input.dueDate})` : ''}.`
      : `${input.senderName?.trim() || 'Your team lead'} sent you a reminder regarding task [${input.taskKey}] "${input.taskTitle}".`;

    const textParts = [
      greeting,
      '',
      introLine,
      ...(input.projectName ? [`Project: ${input.projectName}`] : []),
      ...(input.dueDate ? [`Due Date: ${input.dueDate}`] : []),
      ...(input.priority ? [`Priority: ${input.priority}`] : []),
      ...(input.customMessage?.trim() ? ['', `Note: ${input.customMessage.trim()}`] : []),
      '',
      'View and update this task here:',
      input.taskUrl,
    ];
    const text = textParts.join('\n');

    const safeGreeting = this.escapeHtml(greeting);
    const safeIntro = this.escapeHtml(introLine);
    const safeTaskKey = this.escapeHtml(input.taskKey);
    const safeTitle = this.escapeHtml(input.taskTitle);
    const safeUrl = this.escapeHtml(input.taskUrl);
    const safeProject = input.projectName ? this.escapeHtml(input.projectName) : null;
    const safeDueDate = input.dueDate ? this.escapeHtml(input.dueDate) : null;
    const safePriority = input.priority ? this.escapeHtml(input.priority) : null;
    const safeNote = input.customMessage?.trim() ? this.escapeHtml(input.customMessage.trim()) : null;

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
        <h2 style="margin: 0 0 12px; color: #111827;">${isDueToday ? 'Task Due Today' : 'Task Reminder'}</h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">${safeGreeting}</p>
        <p style="margin: 0 0 16px; line-height: 1.5;">${safeIntro}</p>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px 16px; margin: 0 0 20px;">
          <p style="margin: 0 0 6px; font-weight: 600; color: #111827;">[${safeTaskKey}] ${safeTitle}</p>
          ${safeProject ? `<p style="margin: 0 0 4px; font-size: 13px; color: #4b5563;"><strong>Project:</strong> ${safeProject}</p>` : ''}
          ${safeDueDate ? `<p style="margin: 0 0 4px; font-size: 13px; color: #4b5563;"><strong>Due Date:</strong> ${safeDueDate}</p>` : ''}
          ${safePriority ? `<p style="margin: 0; font-size: 13px; color: #4b5563;"><strong>Priority:</strong> ${safePriority}</p>` : ''}
        </div>
        ${
          safeNote
            ? `<div style="border-left: 3px solid #2563eb; padding-left: 12px; margin: 0 0 20px; color: #374151; font-size: 14px; line-height: 1.5;"><strong>Note:</strong> ${safeNote}</div>`
            : ''
        }
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">
            Open Task
          </a>
        </p>
        <p style="margin: 0; font-size: 13px; color: #4b5563; line-height: 1.5;">
          Or copy and paste this link into your browser:<br />
          <a href="${safeUrl}" style="color: #2563eb; word-break: break-all;">${safeUrl}</a>
        </p>
      </div>
    `.trim();

    return this.dispatch({
      to: input.to,
      subject,
      html,
      text,
    });
  }

  async sendLeaveRequestSubmittedEmail(
    input: SendLeaveRequestSubmittedEmailInput,
  ): Promise<MailSendResult> {
    const greeting = input.recipientName?.trim() ? `Hi ${input.recipientName.trim()},` : 'Hi,';
    const daysLabel = input.isHalfDay
      ? `${input.totalDays} day (Half Day)`
      : `${input.totalDays} ${input.totalDays === 1 ? 'day' : 'days'}`;
    const dateRange =
      input.startDate === input.endDate
        ? input.startDate
        : `${input.startDate} → ${input.endDate}`;

    const subject = `[Altezzai] New Leave Request from ${input.employeeName} (${input.leaveTypeName})`;
    const text = [
      greeting,
      '',
      `${input.employeeName}${input.employeeCode ? ` (${input.employeeCode})` : ''} has submitted a new leave request.`,
      ...(input.departmentName ? [`Department: ${input.departmentName}`] : []),
      `Leave Type: ${input.leaveTypeName}`,
      `Dates: ${dateRange}`,
      `Duration: ${daysLabel}`,
      `Reason: ${input.reason}`,
      '',
      'Review this leave request here:',
      input.reviewUrl,
    ].join('\n');

    const safeGreeting = this.escapeHtml(greeting);
    const safeEmp = this.escapeHtml(input.employeeName);
    const safeCode = input.employeeCode ? this.escapeHtml(input.employeeCode) : null;
    const safeDept = input.departmentName ? this.escapeHtml(input.departmentName) : null;
    const safeType = this.escapeHtml(input.leaveTypeName);
    const safeDates = this.escapeHtml(dateRange);
    const safeDays = this.escapeHtml(daysLabel);
    const safeReason = this.escapeHtml(input.reason);
    const safeUrl = this.escapeHtml(input.reviewUrl);

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
        <div style="margin-bottom: 16px; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #2563eb; text-transform: uppercase;">Altezzai ERP</div>
        <h2 style="margin: 0 0 12px; color: #111827;">New Leave Request Submitted</h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">${safeGreeting}</p>
        <p style="margin: 0 0 16px; line-height: 1.5;">
          <strong>${safeEmp}</strong>${safeCode ? ` (${safeCode})` : ''} has requested leave and is awaiting review.
        </p>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px 16px; margin: 0 0 20px; font-size: 14px; line-height: 1.6;">
          ${safeDept ? `<p style="margin: 0 0 4px;"><strong>Department:</strong> ${safeDept}</p>` : ''}
          <p style="margin: 0 0 4px;"><strong>Leave Type:</strong> ${safeType}</p>
          <p style="margin: 0 0 4px;"><strong>Dates:</strong> ${safeDates}</p>
          <p style="margin: 0 0 4px;"><strong>Duration:</strong> ${safeDays}</p>
          <p style="margin: 0;"><strong>Reason:</strong> ${safeReason}</p>
        </div>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">
            Review Leave Request
          </a>
        </p>
        <p style="margin: 0; font-size: 13px; color: #4b5563; line-height: 1.5;">
          Or copy and paste this link into your browser:<br />
          <a href="${safeUrl}" style="color: #2563eb; word-break: break-all;">${safeUrl}</a>
        </p>
      </div>
    `.trim();

    return this.dispatch({ to: input.to, subject, html, text });
  }

  async sendLeaveDecisionEmail(input: SendLeaveDecisionEmailInput): Promise<MailSendResult> {
    const isApproved = input.decision === 'approved';
    const decisionLabel = isApproved ? 'Approved' : 'Rejected';
    const greeting = input.employeeName?.trim() ? `Hi ${input.employeeName.trim()},` : 'Hi,';
    const daysLabel = input.isHalfDay
      ? `${input.totalDays} day (Half Day)`
      : `${input.totalDays} ${input.totalDays === 1 ? 'day' : 'days'}`;
    const dateRange =
      input.startDate === input.endDate
        ? input.startDate
        : `${input.startDate} → ${input.endDate}`;

    const subject = `[Altezzai] Your ${input.leaveTypeName} Request Was ${decisionLabel}`;
    const text = [
      greeting,
      '',
      `Your ${input.leaveTypeName} request (${dateRange}, ${daysLabel}) has been ${decisionLabel.toLowerCase()}${input.reviewerName ? ` by ${input.reviewerName}` : ''}.`,
      ...(input.reviewNote?.trim() ? ['', `Note: ${input.reviewNote.trim()}`] : []),
      '',
      'View your leave status here:',
      input.portalUrl,
    ].join('\n');

    const safeGreeting = this.escapeHtml(greeting);
    const safeType = this.escapeHtml(input.leaveTypeName);
    const safeDates = this.escapeHtml(dateRange);
    const safeDays = this.escapeHtml(daysLabel);
    const safeReviewer = input.reviewerName ? this.escapeHtml(input.reviewerName) : null;
    const safeNote = input.reviewNote?.trim() ? this.escapeHtml(input.reviewNote.trim()) : null;
    const safeUrl = this.escapeHtml(input.portalUrl);
    const badgeColor = isApproved ? '#16a34a' : '#dc2626';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
        <div style="margin-bottom: 16px; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #2563eb; text-transform: uppercase;">Altezzai ERP</div>
        <h2 style="margin: 0 0 12px; color: #111827;">
          Leave Request <span style="color: ${badgeColor};">${decisionLabel}</span>
        </h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">${safeGreeting}</p>
        <p style="margin: 0 0 16px; line-height: 1.5;">
          Your leave request has been <strong>${decisionLabel.toLowerCase()}</strong>${safeReviewer ? ` by <strong>${safeReviewer}</strong>` : ''}.
        </p>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px 16px; margin: 0 0 20px; font-size: 14px; line-height: 1.6;">
          <p style="margin: 0 0 4px;"><strong>Leave Type:</strong> ${safeType}</p>
          <p style="margin: 0 0 4px;"><strong>Dates:</strong> ${safeDates}</p>
          <p style="margin: 0;"><strong>Duration:</strong> ${safeDays}</p>
        </div>
        ${
          safeNote
            ? `<div style="border-left: 3px solid ${badgeColor}; padding-left: 12px; margin: 0 0 20px; color: #374151; font-size: 14px; line-height: 1.5;"><strong>Reviewer Note:</strong> ${safeNote}</div>`
            : ''
        }
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">
            View Leave Requests
          </a>
        </p>
      </div>
    `.trim();

    return this.dispatch({ to: input.to, subject, html, text });
  }

  async sendWfhRequestSubmittedEmail(
    input: SendWfhRequestSubmittedEmailInput,
  ): Promise<MailSendResult> {
    const greeting = input.recipientName?.trim() ? `Hi ${input.recipientName.trim()},` : 'Hi,';
    const daysLabel = `${input.totalDays} ${input.totalDays === 1 ? 'day' : 'days'}`;
    const dateRange =
      input.startDate === input.endDate
        ? input.startDate
        : `${input.startDate} → ${input.endDate}`;

    const subject = `[Altezzai] New WFH Request from ${input.employeeName}`;
    const text = [
      greeting,
      '',
      `${input.employeeName}${input.employeeCode ? ` (${input.employeeCode})` : ''} has submitted a Work From Home (WFH) request.`,
      ...(input.departmentName ? [`Department: ${input.departmentName}`] : []),
      `Dates: ${dateRange}`,
      `Duration: ${daysLabel}`,
      `Reason: ${input.reason}`,
      '',
      'Review this WFH request here:',
      input.reviewUrl,
    ].join('\n');

    const safeGreeting = this.escapeHtml(greeting);
    const safeEmp = this.escapeHtml(input.employeeName);
    const safeCode = input.employeeCode ? this.escapeHtml(input.employeeCode) : null;
    const safeDept = input.departmentName ? this.escapeHtml(input.departmentName) : null;
    const safeDates = this.escapeHtml(dateRange);
    const safeDays = this.escapeHtml(daysLabel);
    const safeReason = this.escapeHtml(input.reason);
    const safeUrl = this.escapeHtml(input.reviewUrl);

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
        <div style="margin-bottom: 16px; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #2563eb; text-transform: uppercase;">Altezzai ERP</div>
        <h2 style="margin: 0 0 12px; color: #111827;">New Work From Home Request</h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">${safeGreeting}</p>
        <p style="margin: 0 0 16px; line-height: 1.5;">
          <strong>${safeEmp}</strong>${safeCode ? ` (${safeCode})` : ''} has requested Work From Home and is awaiting review.
        </p>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px 16px; margin: 0 0 20px; font-size: 14px; line-height: 1.6;">
          ${safeDept ? `<p style="margin: 0 0 4px;"><strong>Department:</strong> ${safeDept}</p>` : ''}
          <p style="margin: 0 0 4px;"><strong>Dates:</strong> ${safeDates}</p>
          <p style="margin: 0 0 4px;"><strong>Duration:</strong> ${safeDays}</p>
          <p style="margin: 0;"><strong>Reason:</strong> ${safeReason}</p>
        </div>
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">
            Review WFH Request
          </a>
        </p>
        <p style="margin: 0; font-size: 13px; color: #4b5563; line-height: 1.5;">
          Or copy and paste this link into your browser:<br />
          <a href="${safeUrl}" style="color: #2563eb; word-break: break-all;">${safeUrl}</a>
        </p>
      </div>
    `.trim();

    return this.dispatch({ to: input.to, subject, html, text });
  }

  async sendWfhDecisionEmail(input: SendWfhDecisionEmailInput): Promise<MailSendResult> {
    const isApproved = input.decision === 'approved';
    const decisionLabel = isApproved ? 'Approved' : 'Rejected';
    const greeting = input.employeeName?.trim() ? `Hi ${input.employeeName.trim()},` : 'Hi,';
    const daysLabel = `${input.totalDays} ${input.totalDays === 1 ? 'day' : 'days'}`;
    const dateRange =
      input.startDate === input.endDate
        ? input.startDate
        : `${input.startDate} → ${input.endDate}`;

    const subject = `[Altezzai] Your WFH Request Was ${decisionLabel}`;
    const text = [
      greeting,
      '',
      `Your Work From Home request (${dateRange}, ${daysLabel}) has been ${decisionLabel.toLowerCase()}${input.reviewerName ? ` by ${input.reviewerName}` : ''}.`,
      ...(input.reviewNote?.trim() ? ['', `Note: ${input.reviewNote.trim()}`] : []),
      '',
      'View your WFH requests here:',
      input.portalUrl,
    ].join('\n');

    const safeGreeting = this.escapeHtml(greeting);
    const safeDates = this.escapeHtml(dateRange);
    const safeDays = this.escapeHtml(daysLabel);
    const safeReviewer = input.reviewerName ? this.escapeHtml(input.reviewerName) : null;
    const safeNote = input.reviewNote?.trim() ? this.escapeHtml(input.reviewNote.trim()) : null;
    const safeUrl = this.escapeHtml(input.portalUrl);
    const badgeColor = isApproved ? '#16a34a' : '#dc2626';

    const html = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #1f2937;">
        <div style="margin-bottom: 16px; font-size: 13px; font-weight: 700; letter-spacing: 0.04em; color: #2563eb; text-transform: uppercase;">Altezzai ERP</div>
        <h2 style="margin: 0 0 12px; color: #111827;">
          WFH Request <span style="color: ${badgeColor};">${decisionLabel}</span>
        </h2>
        <p style="margin: 0 0 12px; line-height: 1.5;">${safeGreeting}</p>
        <p style="margin: 0 0 16px; line-height: 1.5;">
          Your Work From Home request has been <strong>${decisionLabel.toLowerCase()}</strong>${safeReviewer ? ` by <strong>${safeReviewer}</strong>` : ''}.
        </p>
        <div style="background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 14px 16px; margin: 0 0 20px; font-size: 14px; line-height: 1.6;">
          <p style="margin: 0 0 4px;"><strong>Dates:</strong> ${safeDates}</p>
          <p style="margin: 0;"><strong>Duration:</strong> ${safeDays}</p>
        </div>
        ${
          safeNote
            ? `<div style="border-left: 3px solid ${badgeColor}; padding-left: 12px; margin: 0 0 20px; color: #374151; font-size: 14px; line-height: 1.5;"><strong>Reviewer Note:</strong> ${safeNote}</div>`
            : ''
        }
        <p style="margin: 24px 0;">
          <a href="${safeUrl}" style="display: inline-block; background-color: #2563eb; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">
            View WFH Requests
          </a>
        </p>
      </div>
    `.trim();

    return this.dispatch({ to: input.to, subject, html, text });
  }

  private async dispatch(payload: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<MailSendResult> {
    try {
      await this.emailProvider.send(payload);
      return { sent: true };
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      this.logger.error(
        `Failed to send email "${payload.subject}" to ${payload.to}: ${errorMessage}`,
        err instanceof Error ? err.stack : undefined,
      );
      return { sent: false, error: errorMessage };
    }
  }
}
