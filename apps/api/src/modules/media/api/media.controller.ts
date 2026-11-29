import {
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '../../identity/api/auth.guard';
import { OriginGuard } from '../../identity/api/origin.guard';
import { PermissionGuard, RequirePermission } from '../../identity/api/permission.guard';
import { MediaService } from '../application/media.service';
@Controller()
export class MediaController {
  constructor(@Inject(MediaService) private readonly media: MediaService) {}
  @Post('admin/media')
  @UseGuards(OriginGuard, AuthGuard, PermissionGuard)
  @RequirePermission('catalog:manage')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  upload(@UploadedFile() file?: { buffer: Buffer; mimetype: string }) {
    return this.media.upload(file);
  }
  @Get('media/:id')
  @Header('Cache-Control', 'public, max-age=31536000, immutable')
  @Header('X-Content-Type-Options', 'nosniff')
  async read(@Param('id', new ParseUUIDPipe()) id: string) {
    return new StreamableFile(await this.media.read(id), { type: 'image/webp' });
  }
}
