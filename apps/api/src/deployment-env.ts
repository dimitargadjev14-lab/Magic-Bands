export function isHosted(env: Record<string, string | undefined>) {
  return ['staging', 'production'].includes(env.APP_ENV ?? '');
}
