export function runtimeConfig(env: Record<string, string | undefined>) {
  const port = Number(env.PORT ?? 4100);
  const origin = env.WEB_ORIGIN ?? 'http://localhost:3100';
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  if (!/^https?:\/\/[^/]+$/.test(origin)) throw new Error('Invalid WEB_ORIGIN');
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  return { port, origin };
}
