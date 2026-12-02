import { isHosted } from './deployment-env';

export function runtimeConfig(env: Record<string, string | undefined>) {
  const host = env.BIND_HOST ?? '127.0.0.1';
  if (!['127.0.0.1', '0.0.0.0', '::'].includes(host)) throw new Error('Invalid BIND_HOST');
  const port = Number(env.PORT ?? 4100);
  const origin = env.WEB_ORIGIN ?? 'http://localhost:3100';
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  if (!/^https?:\/\/[^/]+$/.test(origin)) throw new Error('Invalid WEB_ORIGIN');
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  validateProduction(env, origin);
  return { port, origin, host };
}

function validateProduction(env: Record<string, string | undefined>, origin: string) {
  if (
    env.NODE_ENV === 'production' &&
    !['production', 'staging', 'test'].includes(env.APP_ENV ?? '')
  )
    throw new Error('Explicit APP_ENV is required for a production process');
  if (isHosted(env)) {
    if (!origin.startsWith('https://')) throw new Error('Production requires HTTPS WEB_ORIGIN');
    if (env.MAIL_MODE === 'capture') return validateCapture(env);
    if (env.MAIL_MODE === 'resend') return validateResend(env);
    if (env.MAIL_MODE && env.MAIL_MODE !== 'smtp') throw new Error('Invalid MAIL_MODE');
    if (!env.SMTP_URL?.startsWith('smtps://') || !env.MAIL_FROM)
      throw new Error('Production requires TLS SMTP_URL and MAIL_FROM');
  }
}

function validateResend(env: Record<string, string | undefined>) {
  if (!env.RESEND_API_KEY?.trim() || !env.MAIL_FROM?.trim())
    throw new Error('Resend requires RESEND_API_KEY and MAIL_FROM');
}

function validateCapture(env: Record<string, string | undefined>) {
  if (
    env.APP_ENV !== 'staging' ||
    env.SMTP_URL !== 'smtp://mailpit.railway.internal:1025' ||
    !env.MAIL_FROM
  )
    throw new Error('Mail capture requires staging and the private Mailpit endpoint');
}
