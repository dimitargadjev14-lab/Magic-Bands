export function serverOrigin() {
  const value = process.env.API_INTERNAL_URL ?? 'http://127.0.0.1:4100';
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new Error('API_INTERNAL_URL must be an HTTP origin without credentials or path');
  return url.origin;
}
