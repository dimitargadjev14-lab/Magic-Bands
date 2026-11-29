import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { Locale } from '@magic/contracts';
import { SessionStore, PasswordCodec, IdentityMailer } from './session.store';
import type { ChallengeKind } from './session.store';
import { newToken, readSession, sessionSeconds, tokenDigest } from './session-token';

@Injectable()
export class SessionService {
  constructor(
    @Inject(SessionStore) private readonly store: SessionStore,
    @Inject(PasswordCodec) private readonly passwords: PasswordCodec,
    @Inject(IdentityMailer) private readonly mailer: IdentityMailer,
  ) {}
  async register(email: string, password: string, locale: Locale) {
    const created = await this.store.createAccount(
      email,
      await this.passwords.hash(password),
      locale,
    );
    if (created) await this.requestLink(email, 'verify', locale);
  }
  async login(email: string, password: string) {
    const account = await this.store.findAccount(email);
    const valid = await this.passwords.verify(password, account?.passwordHash ?? '');
    if (!valid || !account || !account.verifiedAt || account.disabled)
      throw new UnauthorizedException();
    const token = newToken();
    await this.store.createSession(
      account,
      tokenDigest(token),
      new Date(Date.now() + sessionSeconds * 1000),
    );
    return token;
  }
  async authenticate(cookie: string | undefined) {
    const token = readSession(cookie);
    if (!token) throw new UnauthorizedException();
    const profile = await this.store.resolveSession(tokenDigest(token), new Date());
    if (!profile) throw new UnauthorizedException();
    return profile;
  }
  async logout(cookie: string | undefined) {
    const token = readSession(cookie);
    if (token) await this.store.revokeSession(tokenDigest(token));
  }
  async requestLink(email: string, kind: ChallengeKind, locale: Locale) {
    const token = newToken();
    const issued = await this.store.issueChallenge(
      email,
      kind,
      tokenDigest(token),
      new Date(Date.now() + 30 * 60 * 1000),
    );
    if (issued) await this.mailer.send(email, kind, token, locale);
  }
  verify(token: string) {
    return this.store.consumeChallenge(tokenDigest(token), 'verify', new Date());
  }
  async reset(token: string, password: string) {
    return this.store.consumeChallenge(
      tokenDigest(token),
      'reset',
      new Date(),
      await this.passwords.hash(password),
    );
  }
}
