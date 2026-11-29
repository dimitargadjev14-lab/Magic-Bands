import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createTransport } from 'nodemailer';
import type { Locale } from '@magic/contracts';
import { IdentityMailer } from '../application/session.store';
import type { ChallengeKind } from '../application/session.store';

@Injectable()
export class SmtpIdentityMailer extends IdentityMailer {
  async send(email: string, kind: ChallengeKind, token: string, locale: Locale) {
    const origin = process.env.WEB_ORIGIN ?? 'http://localhost:3100';
    const url = `${origin}/account?mode=${kind}&token=${token}`;
    const subject =
      locale === 'bg'
        ? 'Magic Bands — потвърждение на профил / парола'
        : 'Magic Bands — account / password confirmation';
    const text =
      locale === 'bg'
        ? `Отвори връзката до 30 минути:\n${url}\nАко не си поискал това действие, игнорирай писмото.`
        : `Open this link within 30 minutes:\n${url}\nIf you did not request this action, ignore this email.`;
    const transport = createTransport(process.env.SMTP_URL ?? 'smtp://127.0.0.1:1025');
    try {
      await transport.sendMail({
        from: process.env.MAIL_FROM ?? 'Magic Bands <no-reply@magic.test>',
        to: email,
        subject,
        text,
      });
    } catch {
      throw new ServiceUnavailableException('MAIL_UNAVAILABLE');
    } finally {
      transport.close();
    }
  }
}
