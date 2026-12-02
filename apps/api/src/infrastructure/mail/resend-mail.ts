import { createHash } from 'node:crypto';
import type { MailMessage } from './mail-message';

export async function resendMail(message: MailMessage) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  if (!['staging', 'production'].includes(process.env.APP_ENV ?? '') || !key || !from)
    throw new Error('MAIL_CONFIGURATION_INVALID');
  const id = createHash('sha256')
    .update(message.messageId ?? JSON.stringify(message))
    .digest('hex');
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(20000),
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `store-mail/${id}`,
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        reply_to: process.env.MAIL_REPLY_TO,
        subject: message.subject,
        text: message.text,
        ...(message.messageId ? { headers: { 'Message-ID': message.messageId } } : {}),
      }),
    });
    if (!response.ok) throw new Error('MAIL_PROVIDER_REJECTED');
    const result: unknown = await response.json();
    if (
      !result ||
      typeof result !== 'object' ||
      !('id' in result) ||
      typeof result.id !== 'string' ||
      !result.id
    )
      throw new Error('MAIL_PROVIDER_INVALID_RESPONSE');
  } catch {
    // Provider responses and network errors can contain credentials or private mail content.
    throw new Error('MAIL_UNAVAILABLE');
  }
}
