export function mediaUrl(id: string) {
  return (process.env.NEXT_PUBLIC_API_URL ?? '/api') + '/media/' + encodeURIComponent(id);
}
