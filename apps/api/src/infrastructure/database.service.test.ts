import { DatabaseService } from './database.service';
test('database lifecycle connects and disconnects', async () => {
  const db = new DatabaseService();
  const connect = jest.spyOn(db, '$connect').mockResolvedValue();
  const disconnect = jest.spyOn(db, '$disconnect').mockResolvedValue();
  await db.onModuleInit();
  await db.onModuleDestroy();
  expect(connect).toHaveBeenCalledTimes(1);
  expect(disconnect).toHaveBeenCalledTimes(1);
});
