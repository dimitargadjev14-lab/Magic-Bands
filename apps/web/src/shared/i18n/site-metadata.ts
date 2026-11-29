import type { Metadata } from 'next';
import type { Locale } from '@magic/contracts';
import { createResources } from './resources';

export function siteUrl() {
  return process.env.SITE_URL ?? 'http://localhost:3100';
}
export function localizedMetadata(locale: Locale): Metadata {
  const messages = createResources()[locale].common;
  return {
    title: messages.title,
    description: messages.description,
    metadataBase: new URL(siteUrl()),
    alternates: { canonical: '/' },
  };
}
