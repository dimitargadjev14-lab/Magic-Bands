import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

export async function bootstrap(port: number, origin: string) {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin });
  app.enableShutdownHooks();
  await app.listen(port, '127.0.0.1');
  return app;
}
