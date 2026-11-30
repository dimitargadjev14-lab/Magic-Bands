import { Inject, Injectable } from '@nestjs/common';
import type { Locale } from '@magic/contracts';
import { SessionStore, PasswordCodec, IdentityMailer } from './session.store';
import type { ChallengeKind } from './session.store';
import * as operations from './session.use-cases';
@Injectable()
export class SessionFacade {
  private readonly dependencies: {
    store: SessionStore;
    passwords: PasswordCodec;
    mailer: IdentityMailer;
  };
  constructor(
    @Inject(SessionStore) store: SessionStore,
    @Inject(PasswordCodec) passwords: PasswordCodec,
    @Inject(IdentityMailer) mailer: IdentityMailer,
  ) {
    this.dependencies = { store, passwords, mailer };
  }
  register(email: string, password: string, locale: Locale) {
    return operations.register(this.dependencies, email, password, locale);
  }
  login(email: string, password: string) {
    return operations.login(this.dependencies, email, password);
  }
  authenticate(cookie: string | undefined) {
    return operations.authenticate(this.dependencies, cookie);
  }
  logout(cookie: string | undefined) {
    return operations.logout(this.dependencies, cookie);
  }
  requestLink(email: string, kind: ChallengeKind, locale: Locale) {
    return operations.requestLink(this.dependencies, email, kind, locale);
  }
  verify(token: string) {
    return operations.verify(this.dependencies, token);
  }
  reset(token: string, password: string) {
    return operations.reset(this.dependencies, token, password);
  }
}
