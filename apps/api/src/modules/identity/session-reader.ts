import type { Profile } from '@magic/contracts';
export abstract class SessionReader {
  abstract authenticate(cookie: string | undefined): Promise<Profile>;
}
