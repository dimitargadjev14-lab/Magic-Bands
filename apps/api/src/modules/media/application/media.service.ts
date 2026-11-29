import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ImageProcessor, MediaStore } from './media.store';
@Injectable()
export class MediaService {
  constructor(
    @Inject(MediaStore) private readonly store: MediaStore,
    @Inject(ImageProcessor) private readonly processor: ImageProcessor,
  ) {}
  async upload(file?: { buffer: Buffer; mimetype: string }) {
    if (
      !file ||
      file.buffer.length > 5 * 1024 * 1024 ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
    )
      throw new BadRequestException('INVALID_IMAGE');
    const bytes = await this.processor.process(file.buffer);
    const id = randomUUID();
    await this.store.put(id, bytes);
    return { id };
  }
  read(id: string) {
    return this.store.read(id);
  }
}
