import type { Profile, Locale } from '@magic/contracts';

export type Account = Profile & {
  passwordHash: string;
  verifiedAt: Date | null;
  disabled: boolean;
};
export type ChallengeKind = 'verify' | 'reset';
export abstract class SessionStore {
  abstract createAccount(email: string, passwordHash: string, locale: Locale): Promise<boolean>;
  abstract findAccount(email: string): Promise<Account | null>;
  abstract createSession(account: Account, tokenHash: string, expires: Date): Promise<void>;
  abstract resolveSession(tokenHash: string, now: Date): Promise<Profile | null>;
  abstract revokeSession(tokenHash: string): Promise<void>;
  abstract issueChallenge(
    email: string,
    kind: ChallengeKind,
    tokenHash: string,
    expires: Date,
  ): Promise<boolean>;
  abstract consumeChallenge(
    tokenHash: string,
    kind: ChallengeKind,
    now: Date,
    passwordHash?: string,
  ): Promise<void>;
}
export abstract class PasswordCodec {
  abstract hash(password: string): Promise<string>;
  abstract verify(password: string, hash: string): Promise<boolean>;
}
export abstract class IdentityMailer {
  abstract send(email: string, kind: ChallengeKind, token: string, locale: Locale): Promise<void>;
}
