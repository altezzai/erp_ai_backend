import { Global, Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';
import { EMAIL_PROVIDER, EmailProvider } from './providers/email-provider.interface';
import { ConsoleEmailProvider } from './providers/console-email.provider';
import { SmtpEmailProvider } from './providers/smtp-email.provider';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: EMAIL_PROVIDER,
      inject: [ConfigService],
      useFactory: (configService: ConfigService): EmailProvider => {
        const logger = new Logger('MailModule');
        const smtpHost = configService.get<string>('SMTP_HOST')?.trim();
        const configuredProvider = configService
          .get<string>('MAIL_PROVIDER')
          ?.trim()
          .toLowerCase();
        const activeProvider = configuredProvider || (smtpHost ? 'smtp' : 'console');

        switch (activeProvider) {
          case 'smtp': {
            if (!smtpHost) {
              logger.warn(
                'MAIL_PROVIDER is set to "smtp" but SMTP_HOST is missing. Falling back to ConsoleEmailProvider.',
              );
              return new ConsoleEmailProvider();
            }

            const port = Number(configService.get<string>('SMTP_PORT', '587'));
            const secureEnv = configService.get<string>('SMTP_SECURE')?.trim().toLowerCase();
            const secure =
              secureEnv !== undefined && secureEnv !== ''
                ? secureEnv === 'true' || secureEnv === '1'
                : port === 465;
            const user = configService.get<string>('SMTP_USER')?.trim() || undefined;
            const pass = configService.get<string>('SMTP_PASS') || undefined;
            const from =
              configService.get<string>('MAIL_FROM')?.trim() || user || 'noreply@localhost';

            logger.log(`Using SmtpEmailProvider (${smtpHost}:${port}, secure=${secure})`);
            return new SmtpEmailProvider({ host: smtpHost, port, secure, user, pass, from });
          }

          case 'console':
          default: {
            if (activeProvider !== 'console') {
              logger.warn(
                `Unknown MAIL_PROVIDER "${activeProvider}". Falling back to ConsoleEmailProvider.`,
              );
            } else {
              logger.log('Using ConsoleEmailProvider (emails will be logged to console)');
            }
            return new ConsoleEmailProvider();
          }
        }
      },
    },
    MailService,
  ],
  exports: [MailService, EMAIL_PROVIDER],
})
export class MailModule {}
