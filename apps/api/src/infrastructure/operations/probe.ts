import { z } from 'zod';

export async function probeStore(env: Record<string, string | undefined>) {
  const config = z
    .object({
      APP_ENV: z.literal('staging'),
      PROBE_ORIGIN: z.literal('https://web-staging-7f27df2a.up.railway.app'),
      STAGING_USERNAME: z.string().min(1),
      STAGING_PASSWORD: z.string().min(24),
    })
    .parse(env);
  const auth = Buffer.from(`${config.STAGING_USERNAME}:${config.STAGING_PASSWORD}`).toString(
    'base64',
  );
  const checks = [
    { path: '/health/live', status: 204, auth: false },
    { path: '/', status: 401, auth: false },
    { path: '/api/health/ready', status: 200, auth: true },
  ];
  for (const check of checks) {
    const response = await fetch(config.PROBE_ORIGIN + check.path, {
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
      headers: check.auth ? { Authorization: `Basic ${auth}` } : {},
    });
    if (response.status !== check.status) throw new Error('STAGING_HEALTH_CHECK_FAILED');
    if (check.auth && (await response.json()).status !== 'ok')
      throw new Error('STAGING_READINESS_INVALID');
  }
}
