import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  CreateBucketCommand,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { DatabaseService } from '../../../infrastructure/database.service';
import { MediaStore } from '../application/media.store';
import { isHosted } from '../../../deployment-env';

export function mediaConfig() {
  const production = isHosted(process.env);
  const endpoint = process.env.MEDIA_ENDPOINT;
  const bucket = process.env.MEDIA_BUCKET;
  const accessKeyId = process.env.MEDIA_ACCESS_KEY;
  const secretAccessKey = process.env.MEDIA_SECRET_KEY;
  if (
    production &&
    (!endpoint?.startsWith('https://') || !bucket || !accessKeyId || !secretAccessKey)
  )
    throw new Error('Production media storage requires HTTPS endpoint, bucket and credentials');
  return {
    local: !production,
    bucket: bucket ?? 'magic-media',
    client: {
      endpoint: endpoint ?? 'http://127.0.0.1:59000',
      region: process.env.MEDIA_REGION ?? 'us-east-1',
      forcePathStyle: true,
      credentials: {
        accessKeyId: accessKeyId ?? 'S3RVER',
        secretAccessKey: secretAccessKey ?? 'S3RVER',
      },
    },
  };
}
@Injectable()
export class S3MediaStore extends MediaStore {
  private readonly config = mediaConfig();
  private readonly client = new S3Client(this.config.client);
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {
    super();
  }
  async put(id: string, bytes: Buffer) {
    const command = new PutObjectCommand({
      Bucket: this.config.bucket,
      Key: id + '.webp',
      Body: bytes,
      ContentType: 'image/webp',
    });
    try {
      await this.client.send(command);
    } catch (error) {
      if (
        !this.config.local ||
        !(error instanceof S3ServiceException) ||
        error.name !== 'NoSuchBucket'
      )
        throw error;
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.config.bucket }));
      } catch (createError) {
        if (
          !(createError instanceof S3ServiceException) ||
          createError.name !== 'BucketAlreadyOwnedByYou'
        )
          throw createError;
      }
      await this.client.send(command);
    }
    await this.db.productMedia.create({ data: { id } });
  }
  async read(id: string) {
    if (!(await this.db.productMedia.findUnique({ where: { id } }))) throw new NotFoundException();
    const result = await this.client.send(
      new GetObjectCommand({ Bucket: this.config.bucket, Key: id + '.webp' }),
    );
    if (!result.Body) throw new NotFoundException();
    return Buffer.from(await result.Body.transformToByteArray());
  }
}
