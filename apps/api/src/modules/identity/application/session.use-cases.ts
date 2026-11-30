import { UnauthorizedException } from '@nestjs/common';
import type { Locale } from '@magic/contracts';
import type { SessionStore, PasswordCodec, IdentityMailer } from './session.store';
import type { ChallengeKind } from './session.store';
import { newToken, readSession, sessionSeconds, tokenDigest } from './session-token';
type Dependencies = { store: SessionStore; passwords: PasswordCodec; mailer: IdentityMailer };
export async function register(
  deps: Dependencies,
  email: string,
  password: string,
  locale: Locale,
) {
  const created = await deps.store.createAccount(
    email,
    await deps.passwords.hash(password),
    locale,
  );
  if (created) await requestLink(deps, email, 'verify', locale);
}
export async function login(deps: Dependencies, email: string, password: string) {
  const account = await deps.store.findAccount(email);
  const valid = await deps.passwords.verify(password, account?.passwordHash ?? '');
  if (!valid || !account || !account.verifiedAt || account.disabled)
    throw new UnauthorizedException();
  const token = newToken();
  await deps.store.createSession(
    account,
    tokenDigest(token),
    new Date(Date.now() + sessionSeconds * 1000),
  );
  return token;
}
export async function authenticate(deps: Dependencies, cookie: string | undefined) {
  const token = readSession(cookie);
  if (!token) throw new UnauthorizedException();
  const profile = await deps.store.resolveSession(tokenDigest(token), new Date());
  if (!profile) throw new UnauthorizedException();
  return profile;
}
export async function logout(deps: Dependencies, cookie: string | undefined) {
  const token = readSession(cookie);
  if (token) await deps.store.revokeSession(tokenDigest(token));
}
export async function requestLink(
  deps: Dependencies,
  email: string,
  kind: ChallengeKind,
  locale: Locale,
) {
  const token = newToken();
  const issued = await deps.store.issueChallenge(
    email,
    kind,
    tokenDigest(token),
    new Date(Date.now() + 30 * 60 * 1000),
  );
  if (issued) await deps.mailer.send(email, kind, token, locale);
}
export function verify(deps: Dependencies, token: string) {
  return deps.store.consumeChallenge(tokenDigest(token), 'verify', new Date());
}
export async function reset(deps: Dependencies, token: string, password: string) {
  return deps.store.consumeChallenge(
    tokenDigest(token),
    'reset',
    new Date(),
    await deps.passwords.hash(password),
  );
}
