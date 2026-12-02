import { createTransport } from 'nodemailer';
import { resendMail } from './resend-mail';

import type { MailMessage } from './mail-message';

export async function deliverMail(message: MailMessage) {
  if (process.env.MAIL_MODE === 'resend') return resendMail(message);
  const transport = createTransport({
    url: process.env.SMTP_URL ?? 'smtp://127.0.0.1:1025',
    connectionTimeout: 10000,
    socketTimeout: 20000,
  });
  try {
    await transport.sendMail({
      ...message,
      from: process.env.MAIL_FROM ?? 'Magic Bands <no-reply@magic.test>',
      replyTo: process.env.MAIL_REPLY_TO,
    });
  } finally {
    transport.close();
  }
}
