import { BadRequestException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { profileSchema } from '@magic/contracts';
import type { Locale } from '@magic/contracts';
import { DatabaseService } from '../../../infrastructure/database.service';
import { SessionStore } from '../application/session.store';
import type { Account, ChallengeKind } from '../application/session.store';

@Injectable()
export class PrismaSessionStore extends SessionStore {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  async createAccount(email: string, passwordHash: string, locale: Locale) {
    const result = await this.db.customer.createMany({
      data: [{ email, passwordHash, locale }],
      skipDuplicates: true,
    });
    return result.count === 1;
  }
  async findAccount(email: string) {
    const row = await this.db.customer.findUnique({ where: { email } });
    return row
      ? {
          ...profileSchema.parse(row),
          passwordHash: row.passwordHash,
          verifiedAt: row.verifiedAt,
          disabled: row.disabled,
        }
      : null;
  }
  async createSession(account: Account, tokenHash: string, expiresAt: Date) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Customer" WHERE id = ${account.id}::uuid FOR UPDATE`;
      const current = await tx.customer.findUnique({ where: { id: account.id } });
      if (
        !current ||
        current.disabled ||
        !current.verifiedAt ||
        current.passwordHash !== account.passwordHash
      )
        throw new UnauthorizedException();
      await tx.session.create({ data: { customerId: account.id, tokenHash, expiresAt } });
    });
  }
  async resolveSession(tokenHash: string, now: Date) {
    const row = await this.db.session.findUnique({
      where: { tokenHash },
      include: { customer: true },
    });
    if (!row || row.expiresAt <= now || row.customer.disabled || !row.customer.verifiedAt)
      return null;
    return profileSchema.parse(row.customer);
  }
  async revokeSession(tokenHash: string) {
    await this.db.session.deleteMany({ where: { tokenHash } });
  }
  async issueChallenge(email: string, kind: ChallengeKind, tokenHash: string, expiresAt: Date) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Customer" WHERE email = ${email} FOR UPDATE`;
      const account = await tx.customer.findUnique({ where: { email } });
      if (!account || account.disabled || (kind === 'verify' && account.verifiedAt)) return false;
      await tx.authChallenge.upsert({
        where: { customerId_kind: { customerId: account.id, kind } },
        create: { customerId: account.id, kind, tokenHash, expiresAt },
        update: { tokenHash, expiresAt },
      });
      return true;
    });
  }
  async consumeChallenge(tokenHash: string, kind: ChallengeKind, now: Date, passwordHash?: string) {
    await this.db.$transaction(async (tx) => {
      const challenge = await tx.authChallenge.findUnique({ where: { tokenHash } });
      if (!challenge || challenge.kind !== kind || challenge.expiresAt <= now)
        throw new BadRequestException('INVALID_LINK');
      await tx.$queryRaw`SELECT id FROM "Customer" WHERE id = ${challenge.customerId}::uuid FOR UPDATE`;
      const account = await tx.customer.findUnique({ where: { id: challenge.customerId } });
      if (!account || account.disabled) throw new BadRequestException('INVALID_LINK');
      const claimed = await tx.authChallenge.deleteMany({
        where: { tokenHash, kind, expiresAt: { gt: now } },
      });
      if (claimed.count !== 1) throw new BadRequestException('INVALID_LINK');
      await tx.customer.update({
        where: { id: account.id },
        data: { verifiedAt: now, passwordHash },
      });
      if (kind === 'reset') {
        await tx.session.deleteMany({ where: { customerId: account.id } });
        await tx.authChallenge.deleteMany({ where: { customerId: account.id } });
      }
    });
  }
}
