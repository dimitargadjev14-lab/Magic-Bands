import { BadRequestException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { ImageProcessor, MediaStore } from './media.store';
type Dependencies = { store: MediaStore; processor: ImageProcessor };
export async function upload(deps: Dependencies, file?: { buffer: Buffer; mimetype: string }) {
  if (
    !file ||
    file.buffer.length > 5 * 1024 * 1024 ||
    !['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
  )
    throw new BadRequestException('INVALID_IMAGE');
  const bytes = await deps.processor.process(file.buffer);
  const id = randomUUID();
  await deps.store.put(id, bytes);
  return { id };
}
export function read(deps: Dependencies, id: string) {
  return deps.store.read(id);
}
