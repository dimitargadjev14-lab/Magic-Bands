import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SafeLogger } from './infrastructure/safe-logger';
import type { INestApplication } from '@nestjs/common';

export async function bootstrap(
  port: number,
  origin: string,
  host = '127.0.0.1',
  configure?: (app: INestApplication) => void,
) {
  const app = await NestFactory.create(AppModule, { logger: new SafeLogger() });
  app.enableCors({ origin, credentials: true });
  app.enableShutdownHooks();
  configure?.(app);
  await app.listen(port, host);
  return app;
}
