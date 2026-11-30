import { Inject, Injectable } from '@nestjs/common';
import { ImageProcessor, MediaStore } from './media.store';
import * as operations from './media.use-cases';
@Injectable()
export class MediaFacade {
  private readonly dependencies: { store: MediaStore; processor: ImageProcessor };
  constructor(
    @Inject(MediaStore) store: MediaStore,
    @Inject(ImageProcessor) processor: ImageProcessor,
  ) {
    this.dependencies = { store, processor };
  }
  upload(file?: { buffer: Buffer; mimetype: string }) {
    return operations.upload(this.dependencies, file);
  }
  read(id: string) {
    return operations.read(this.dependencies, id);
  }
}
