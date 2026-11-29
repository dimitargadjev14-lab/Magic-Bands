import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { AuthGuard } from './api/auth.guard';
import { PermissionGuard } from './api/permission.guard';
import { IdentityController } from './api/identity.controller';
import { IdentityService } from './application/identity.service';
import { IdentityStore } from './application/identity.store';
import { SessionStore, PasswordCodec, IdentityMailer } from './application/session.store';
import { SessionService } from './application/session.service';
import { PrismaSessionStore } from './infrastructure/prisma-session.store';
import { ScryptPasswordCodec } from './infrastructure/password-codec';
import { SmtpIdentityMailer } from './infrastructure/smtp-identity.mailer';
import { OriginGuard } from './api/origin.guard';
import { SessionController } from './api/session.controller';
import { PrismaIdentityStore } from './infrastructure/prisma-identity.store';

@Module({
  imports: [DatabaseModule],
  controllers: [IdentityController, SessionController],
  providers: [
    IdentityService,
    SessionService,
    OriginGuard,
    AuthGuard,
    PermissionGuard,
    { provide: IdentityStore, useClass: PrismaIdentityStore },
    { provide: SessionStore, useClass: PrismaSessionStore },
    { provide: PasswordCodec, useClass: ScryptPasswordCodec },
    { provide: IdentityMailer, useClass: SmtpIdentityMailer },
  ],
  exports: [OriginGuard, AuthGuard, PermissionGuard, IdentityService, SessionService],
})
export class IdentityModule {}
