export abstract class MediaStore {
  abstract put(id: string, bytes: Buffer): Promise<void>;
  abstract read(id: string): Promise<Buffer>;
}
export abstract class ImageProcessor {
  abstract process(bytes: Buffer): Promise<Buffer>;
}
