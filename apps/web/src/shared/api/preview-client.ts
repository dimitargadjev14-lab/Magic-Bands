import { serverOrigin } from './server-origin';
import { profileSchema, previewEmailAllowed } from '@magic/contracts';

export async function previewSession(cookie: string | undefined) {
  if (!cookie) return false;
  const response = await fetch(`${serverOrigin()}/identity/me`, {
    headers: { cookie: `magic_session=${cookie}` },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 401 || response.status === 403) return false;
  if (!response.ok) throw new Error('PREVIEW_UNAVAILABLE');
  return previewEmailAllowed(
    profileSchema.parse(await response.json()).email,
    process.env.PREVIEW_EMAILS,
  );
}
