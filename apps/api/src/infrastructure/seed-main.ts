import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { seedCatalog } from './seed';

const database = new PrismaClient();
void seedCatalog(database, process.env.DATABASE_URL ?? '')
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => database.$disconnect());
