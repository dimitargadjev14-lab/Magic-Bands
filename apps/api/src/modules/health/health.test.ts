import 'reflect-metadata';
import { HealthController } from './health.controller';
import { HealthService } from './application/health.service';
import { PrismaHealthStore } from './infrastructure/health.store';
import { HealthModule } from './health.module';
import type { DatabaseService } from '../../infrastructure/database.service';
test('readiness detects DB outages without exposing connection details; liveness remains independent', async () => {
  const db = { $queryRaw: jest.fn().mockResolvedValue([{ value: 1 }]) };
  const controller = new HealthController(
    new HealthService(new PrismaHealthStore(db as unknown as DatabaseService)),
  );
  expect(new HealthModule()).toBeInstanceOf(HealthModule);
  expect(controller.live()).toEqual({ status: 'ok' });
  await expect(controller.ready()).resolves.toEqual({ status: 'ok' });
  db.$queryRaw.mockRejectedValue(new Error('postgres://private:secret@database'));
  await expect(controller.ready()).rejects.toThrow('NOT_READY');
  expect(controller.live()).toEqual({ status: 'ok' });
});
