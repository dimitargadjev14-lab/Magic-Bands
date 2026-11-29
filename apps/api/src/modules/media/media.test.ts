import 'reflect-metadata';
import sharp from 'sharp';
import { MediaService } from './application/media.service';
import { MediaStore, ImageProcessor } from './application/media.store';
import { MediaController } from './api/media.controller';
import { SharpImageProcessor } from './infrastructure/sharp-image.processor';
class Store extends MediaStore {
  put = jest.fn().mockResolvedValue(undefined);
  read = jest.fn().mockResolvedValue(Buffer.from('image'));
}
class Processor extends ImageProcessor {
  process = jest.fn().mockResolvedValue(Buffer.from('webp'));
}
test('upload limits and MIME allowlist precede processing; controller returns safe WebP responses', async () => {
  const store = new Store(),
    processor = new Processor(),
    service = new MediaService(store, processor),
    controller = new MediaController(service);
  for (const file of [
    undefined,
    { buffer: Buffer.alloc(5 * 1024 * 1024 + 1), mimetype: 'image/jpeg' },
    { buffer: Buffer.from('svg'), mimetype: 'image/svg+xml' },
  ])
    await expect(controller.upload(file)).rejects.toThrow('INVALID_IMAGE');
  expect(processor.process).not.toHaveBeenCalled();
  const result = await controller.upload({ buffer: Buffer.from('jpeg'), mimetype: 'image/jpeg' });
  expect(store.put).toHaveBeenCalledWith(result.id, Buffer.from('webp'));
  const response = await controller.read(result.id);
  expect(response.getHeaders().type).toBe('image/webp');
  expect(Reflect.getMetadata('permission', controller.upload)).toBe('catalog:manage');
});
test('image processor decodes real images, resizes and strips source metadata', async () => {
  const processor = new SharpImageProcessor();
  const source = await sharp({
    create: { width: 1700, height: 20, channels: 3, background: 'red' },
  })
    .jpeg()
    .toBuffer();
  const result = await processor.process(source);
  const meta = await sharp(result).metadata();
  expect(meta.format).toBe('webp');
  expect(meta.width).toBe(1600);
  expect(meta.exif).toBeUndefined();
  await expect(processor.process(Buffer.from('not an image'))).rejects.toThrow('INVALID_IMAGE');
  await expect(
    processor.process(Buffer.from('<svg width="10" height="10"></svg>')),
  ).rejects.toThrow('INVALID_IMAGE');
});
