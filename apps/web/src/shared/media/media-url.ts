export function mediaUrl(id: string) {
  return (
    (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4100') +
    '/media/' +
    encodeURIComponent(id)
  );
}
