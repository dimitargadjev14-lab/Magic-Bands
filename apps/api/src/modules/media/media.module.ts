import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/identity.module';
import { MediaController } from './api/media.controller';
import { MediaService } from './application/media.service';
import { MediaStore, ImageProcessor } from './application/media.store';
import { S3MediaStore } from './infrastructure/s3-media.store';
import { SharpImageProcessor } from './infrastructure/sharp-image.processor';
@Module({
  imports: [DatabaseModule, IdentityModule],
  controllers: [MediaController],
  providers: [
    MediaService,
    { provide: MediaStore, useClass: S3MediaStore },
    { provide: ImageProcessor, useClass: SharpImageProcessor },
  ],
})
export class MediaModule {}
