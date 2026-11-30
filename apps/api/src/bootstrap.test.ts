import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { bootstrap } from './bootstrap';
import { AppModule } from './app.module';
import { SafeLogger } from './infrastructure/safe-logger';

jest.mock('@nestjs/core', () => ({
  ...jest.requireActual('@nestjs/core'),
  NestFactory: { create: jest.fn() },
}));
test('wires application, CORS, shutdown hooks and listener', async () => {
  const app = {
    enableCors: jest.fn(),
    enableShutdownHooks: jest.fn(),
    listen: jest.fn().mockResolvedValue(undefined),
  };
  jest.mocked(NestFactory.create).mockResolvedValue(app as never);
  await expect(bootstrap(4100, 'http://localhost:3100')).resolves.toBe(app);
  expect(NestFactory.create).toHaveBeenCalledWith(AppModule, { logger: expect.any(SafeLogger) });
  const configure = jest.fn();
  await bootstrap(4100, 'http://localhost:3100', '0.0.0.0', configure);
  expect(configure).toHaveBeenCalledWith(app);
  expect(configure.mock.invocationCallOrder[0]).toBeLessThan(
    app.listen.mock.invocationCallOrder[1] as number,
  );
  expect(app.listen).toHaveBeenLastCalledWith(4100, '0.0.0.0');
  expect(app.enableCors).toHaveBeenCalledWith({
    origin: 'http://localhost:3100',
    credentials: true,
  });
  expect(app.enableShutdownHooks).toHaveBeenCalledTimes(2);
  expect(app.listen).toHaveBeenCalledWith(4100, '127.0.0.1');
  expect(Reflect.getMetadata('controllers', AppModule)).toHaveLength(1);
  expect(Reflect.getMetadata('providers', AppModule)).toHaveLength(3);
});
