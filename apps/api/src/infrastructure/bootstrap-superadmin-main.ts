import 'reflect-metadata';
import 'dotenv/config';
import { DatabaseService } from './database.service';
import { PrismaIdentityStore } from '../modules/identity/infrastructure/prisma-identity.store';
import { bootstrapSuperadmin } from '../modules/identity/infrastructure/bootstrap-superadmin';

const database = new DatabaseService();
void bootstrapSuperadmin(new PrismaIdentityStore(database), process.env.BOOTSTRAP_EMAIL ?? '')
  .catch(() => {
    console.error(
      'Superadmin bootstrap failed. Check the verified email, database and existing roles.',
    );
    process.exitCode = 1;
  })
  .finally(() => database.$disconnect());
