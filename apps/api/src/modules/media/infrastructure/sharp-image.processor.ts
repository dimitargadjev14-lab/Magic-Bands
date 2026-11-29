import { BadRequestException, Injectable } from '@nestjs/common';
import sharp from 'sharp';
import { ImageProcessor } from '../application/media.store';
@Injectable()
export class SharpImageProcessor extends ImageProcessor {
  async process(bytes: Buffer) {
    try {
      const image = sharp(bytes, { limitInputPixels: 20000000, animated: false });
      const meta = await image.metadata();
      if (!['jpeg', 'png', 'webp'].includes(meta.format) || (meta.pages ?? 1) > 1)
        throw new Error('Unsupported image');
      return await image
        .rotate()
        .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
    } catch {
      throw new BadRequestException('INVALID_IMAGE');
    }
  }
}
