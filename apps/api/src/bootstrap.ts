import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

export async function bootstrap(port: number, origin: string, host = '127.0.0.1') {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin, credentials: true });
  app.enableShutdownHooks();
  await app.listen(port, host);
  return app;
}
