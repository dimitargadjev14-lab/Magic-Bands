import { mailBrand } from '../../../infrastructure/mail/mail-brand';
import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { deliverMail } from '../../../infrastructure/mail/deliver-mail';
import type { Locale } from '@magic/contracts';
import { IdentityMailer } from '../application/session.store';
import type { ChallengeKind } from '../application/session.store';

@Injectable()
export class TransactionalIdentityMailer extends IdentityMailer {
  async send(email: string, kind: ChallengeKind, token: string, locale: Locale) {
    const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3100';
    const url = `${origin}/account?mode=${kind}&token=${token}`;
    const subject =
      locale === 'bg'
        ? `${mailBrand()} — потвърждение на профил / парола`
        : `${mailBrand()} — account / password confirmation`;
    const text =
      locale === 'bg'
        ? `Отвори връзката до 30 минути:\n${url}\nАко не си поискал това действие, игнорирай писмото.`
        : `Open this link within 30 minutes:\n${url}\nIf you did not request this action, ignore this email.`;
    try {
      await deliverMail({
        to: email,
        subject,
        text,
      });
    } catch {
      throw new ServiceUnavailableException('MAIL_UNAVAILABLE');
    }
  }
}
