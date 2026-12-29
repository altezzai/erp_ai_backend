import { MailService } from './mail.service';
import { EmailProvider } from './providers/email-provider.interface';

describe('MailService', () => {
  it('sends invitation email through provider and returns sent: true', async () => {
    const provider: EmailProvider = {
      send: jest.fn().mockResolvedValue(undefined),
    };
    const service = new MailService(provider);

    const res = await service.sendInvitationEmail({
      to: 'newuser@example.com',
      employeeName: 'Alex Rivera',
      organizationName: 'Altezza ERP',
      activationUrl: 'https://erp.example.com/activate-account?token=abc',
      expiresInHours: 72,
    });

    expect(res).toEqual({ sent: true });
    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'newuser@example.com',
        subject: "You're invited to join Altezza ERP",
        text: expect.stringContaining('https://erp.example.com/activate-account?token=abc'),
        html: expect.stringContaining('https://erp.example.com/activate-account?token=abc'),
      }),
    );
  });

  it('catches provider errors and returns sent: false without throwing', async () => {
    const provider: EmailProvider = {
      send: jest.fn().mockRejectedValue(new Error('SMTP connection refused')),
    };
    const service = new MailService(provider);

    const res = await service.sendPasswordResetEmail({
      to: 'user@example.com',
      resetUrl: 'https://erp.example.com/reset-password?token=xyz',
    });

    expect(res).toEqual({ sent: false, error: 'SMTP connection refused' });
  });
});
