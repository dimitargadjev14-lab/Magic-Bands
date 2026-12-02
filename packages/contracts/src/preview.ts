export function previewEmailAllowed(email: unknown, configured: string | undefined) {
  const allowed = (configured ?? '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  return typeof email === 'string' && allowed.includes(email.trim().toLowerCase());
}
