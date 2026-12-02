import { SessionReader } from './session-reader';
import { APP_GUARD } from '@nestjs/core';
import { PreviewGuard } from './api/preview.guard';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { AuthGuard } from './api/auth.guard';
import { PermissionGuard } from './api/permission.guard';
import { IdentityController } from './api/identity.controller';
import { IdentityFacade } from './application/identity.facade';
import { IdentityStore } from './application/identity.store';
import { SessionStore, PasswordCodec, IdentityMailer } from './application/session.store';
import { SessionFacade } from './application/session.facade';
import { PrismaSessionStore } from './infrastructure/prisma-session.store';
import { ScryptPasswordCodec } from './infrastructure/password-codec';
import { TransactionalIdentityMailer } from './infrastructure/transactional-identity.mailer';
import { OriginGuard } from './api/origin.guard';
import { SessionController } from './api/session.controller';
import { PrismaIdentityStore } from './infrastructure/prisma-identity.store';

@Module({
  imports: [DatabaseModule],
  controllers: [IdentityController, SessionController],
  providers: [
    { provide: APP_GUARD, useClass: PreviewGuard },
    { provide: SessionReader, useExisting: SessionFacade },
    IdentityFacade,
    SessionFacade,
    OriginGuard,
    AuthGuard,
    PermissionGuard,
    { provide: IdentityStore, useClass: PrismaIdentityStore },
    { provide: SessionStore, useClass: PrismaSessionStore },
    { provide: PasswordCodec, useClass: ScryptPasswordCodec },
    { provide: IdentityMailer, useClass: TransactionalIdentityMailer },
  ],
  exports: [SessionReader, OriginGuard, AuthGuard, PermissionGuard, IdentityFacade, SessionFacade],
})
export class IdentityModule {}
