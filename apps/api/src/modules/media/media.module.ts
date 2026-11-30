import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/public-module';
import { MediaController } from './api/media.controller';
import { MediaFacade } from './application/media.facade';
import { MediaStore, ImageProcessor } from './application/media.store';
import { S3MediaStore } from './infrastructure/s3-media.store';
import { SharpImageProcessor } from './infrastructure/sharp-image.processor';
@Module({
  imports: [DatabaseModule, IdentityModule],
  controllers: [MediaController],
  providers: [
    MediaFacade,
    { provide: MediaStore, useClass: S3MediaStore },
    { provide: ImageProcessor, useClass: SharpImageProcessor },
  ],
})
export class MediaModule {}
