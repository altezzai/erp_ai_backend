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
