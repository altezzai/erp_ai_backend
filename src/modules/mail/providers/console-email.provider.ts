import { Logger } from '@nestjs/common';
import { EmailPayload, EmailProvider } from './email-provider.interface';

export class ConsoleEmailProvider implements EmailProvider {
  private readonly logger = new Logger(ConsoleEmailProvider.name);

  async send(payload: EmailPayload): Promise<void> {
    this.logger.log(
      [
        '================ [ConsoleEmailProvider] ================',
        `To:      ${payload.to}`,
        `Subject: ${payload.subject}`,
        '--------------------------------------------------------',
        payload.text,
        '========================================================',
      ].join('\n'),
    );
  }
}
