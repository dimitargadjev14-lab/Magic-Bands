import { cookies } from 'next/headers';
import { localeCookie, normalizeLocale } from './locale';

export async function requestLocale() {
  return normalizeLocale((await cookies()).get(localeCookie)?.value);
}
