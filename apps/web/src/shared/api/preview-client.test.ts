import { previewSession } from './preview-client';
const original = { ...process.env };
afterEach(() => {
  jest.restoreAllMocks();
  process.env = { ...original };
});
test('no cookie cannot grant access or contact the API', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  expect(await previewSession(undefined)).toBe(false);
  expect(fetch).not.toHaveBeenCalled();
});
test.each([401, 403])('denied session %s stays denied', async (status) => {
  jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status }));
  expect(await previewSession('token')).toBe(false);
});
test('checks verified profile against configuration, uses fixed origin and no cached session', async () => {
  process.env.API_INTERNAL_URL = 'http://api.test';
  process.env.PREVIEW_EMAILS = 'owner@example.test';
  const profile = {
    id: '00000000-0000-4000-8000-000000000001',
    email: 'owner@example.test',
    role: 'customer',
    locale: 'bg',
  };
  const fetch = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(Response.json(profile))
    .mockResolvedValueOnce(Response.json({ ...profile, email: 'outsider@example.test' }));
  expect(await previewSession('token')).toBe(true);
  expect(fetch).toHaveBeenCalledWith(
    'http://api.test/identity/me',
    expect.objectContaining({
      cache: 'no-store',
      redirect: 'error',
      headers: { cookie: 'magic_session=token' },
    }),
  );
  expect(await previewSession('token')).toBe(false);
  fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
  await expect(previewSession('token')).rejects.toThrow('PREVIEW_UNAVAILABLE');
  fetch.mockResolvedValueOnce(Response.json({}));
  await expect(previewSession('token')).rejects.toThrow();
  fetch.mockRejectedValueOnce(new Error('offline'));
  await expect(previewSession('token')).rejects.toThrow('offline');
});
