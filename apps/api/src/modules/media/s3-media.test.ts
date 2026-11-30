import 'reflect-metadata';
import { S3Client, S3ServiceException, PutObjectCommand } from '@aws-sdk/client-s3';
import { DatabaseService } from '../../infrastructure/database.service';
import { S3MediaStore, mediaConfig } from './infrastructure/s3-media.store';
function failure(name: string) {
  return new S3ServiceException({ name, $fault: 'client', $metadata: {} });
}
const original = { ...process.env };
afterEach(() => {
  process.env = { ...original };
  jest.restoreAllMocks();
});
test.each(['production', 'staging'])(
  'local defaults and explicit %s storage configuration',
  (environment) => {
    for (const key of [
      'APP_ENV',
      'MEDIA_ENDPOINT',
      'MEDIA_BUCKET',
      'MEDIA_ACCESS_KEY',
      'MEDIA_SECRET_KEY',
      'MEDIA_REGION',
    ])
      Reflect.deleteProperty(process.env, key);
    expect(mediaConfig().client.endpoint).toBe('http://127.0.0.1:59000');
    process.env.APP_ENV = environment;
    expect(mediaConfig).toThrow();
    process.env.MEDIA_ENDPOINT = 'https://s3.example.test';
    expect(mediaConfig).toThrow();
    process.env.MEDIA_BUCKET = 'products';
    expect(mediaConfig).toThrow();
    process.env.MEDIA_ACCESS_KEY = 'key';
    expect(mediaConfig).toThrow();
    process.env.MEDIA_SECRET_KEY = 'secret';
    process.env.MEDIA_REGION = 'eu-west-1';
    expect(mediaConfig()).toMatchObject({
      local: false,
      bucket: 'products',
      client: { region: 'eu-west-1' },
    });
  },
);
test('S3 writes register validated media, create local buckets and tolerate parallel bucket creation', async () => {
  delete process.env.APP_ENV;
  const send = (jest.spyOn(S3Client.prototype, 'send') as unknown as jest.Mock).mockResolvedValue(
    {} as never,
  );
  const db = new DatabaseService();
  const create = jest.spyOn(db.productMedia, 'create').mockResolvedValue({ id: 'id' });
  const store = new S3MediaStore(db);
  await store.put('id', Buffer.from('image'));
  expect(send).toHaveBeenCalledWith(expect.any(PutObjectCommand));
  expect(create).toHaveBeenCalledWith({ data: { id: 'id' } });
  send.mockRejectedValueOnce(failure('NoSuchBucket')).mockResolvedValueOnce({} as never);
  await store.put('id', Buffer.from('image'));
  send
    .mockRejectedValueOnce(failure('NoSuchBucket'))
    .mockRejectedValueOnce(failure('BucketAlreadyOwnedByYou'));
  await store.put('id', Buffer.from('image'));
  for (const error of [new Error('offline'), failure('AccessDenied')]) {
    send.mockRejectedValueOnce(error);
    await expect(store.put('id', Buffer.from('image'))).rejects.toThrow();
    send.mockRejectedValueOnce(failure('NoSuchBucket')).mockRejectedValueOnce(error);
    await expect(store.put('id', Buffer.from('image'))).rejects.toThrow();
  }
});
test('production never creates buckets and reads require a known media ID and object body', async () => {
  Object.assign(process.env, {
    APP_ENV: 'production',
    MEDIA_ENDPOINT: 'https://s3.example.test',
    MEDIA_BUCKET: 'products',
    MEDIA_ACCESS_KEY: 'key',
    MEDIA_SECRET_KEY: 'secret',
  });
  const send = jest.spyOn(S3Client.prototype, 'send') as unknown as jest.Mock;
  send.mockRejectedValueOnce(failure('NoSuchBucket'));
  const db = new DatabaseService();
  const store = new S3MediaStore(db);
  await expect(store.put('id', Buffer.from('image'))).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(1);
  jest
    .spyOn(db.productMedia, 'findUnique')
    .mockResolvedValueOnce(null)
    .mockResolvedValue({ id: 'id' });
  await expect(store.read('id')).rejects.toThrow();
  send.mockResolvedValueOnce({} as never);
  await expect(store.read('id')).rejects.toThrow();
  send.mockResolvedValueOnce({
    Body: { transformToByteArray: async () => new Uint8Array([1, 2]) },
  } as never);
  expect(await store.read('id')).toEqual(Buffer.from([1, 2]));
});
