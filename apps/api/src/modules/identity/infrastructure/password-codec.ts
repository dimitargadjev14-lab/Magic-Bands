import { Injectable } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { PasswordCodec } from '../application/session.store';

function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 },
      (error, key) => {
        if (error) reject(error);
        else resolve(key);
      },
    );
  });
}
@Injectable()
export class ScryptPasswordCodec extends PasswordCodec {
  async hash(password: string) {
    const salt = randomBytes(16).toString('hex');
    return `scrypt$${salt}$${(await derive(password, salt)).toString('hex')}`;
  }
  async verify(password: string, hash: string) {
    const match = /^scrypt\$([a-f0-9]{32})\$([a-f0-9]{128})$/.exec(hash);
    // A fixed dummy hash keeps unknown-account login on the same expensive path.
    const salt = match?.[1] ?? '00000000000000000000000000000000';
    const expected = Buffer.from(match?.[2] ?? '0'.repeat(128), 'hex');
    const equal = timingSafeEqual(await derive(password, salt), expected);
    return Boolean(match) && equal;
  }
}
