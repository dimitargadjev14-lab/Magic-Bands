import { probeStore } from './probe';
const env = {
  APP_ENV: 'staging',
  PROBE_ORIGIN: 'https://web-staging-7f27df2a.up.railway.app',
  STAGING_USERNAME: 'reviewer',
  STAGING_PASSWORD: 'a'.repeat(24),
};
afterEach(() => jest.restoreAllMocks());
test('checks public liveness, closed gate and authenticated database readiness', async () => {
  const fetch = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ status: 'ok' }));
  await probeStore(env);
  expect(fetch).toHaveBeenNthCalledWith(
    1,
    env.PROBE_ORIGIN + '/health/live',
    expect.objectContaining({ headers: {}, redirect: 'error' }),
  );
  expect(fetch).toHaveBeenNthCalledWith(
    3,
    env.PROBE_ORIGIN + '/api/health/ready',
    expect.objectContaining({
      headers: {
        Authorization:
          'Basic ' +
          Buffer.from(env.STAGING_USERNAME + ':' + env.STAGING_PASSWORD).toString('base64'),
      },
    }),
  );
});
test('rejects redirects, network errors, an open gate and unhealthy readiness', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  fetch.mockRejectedValueOnce(new Error('network'));
  await expect(probeStore(env)).rejects.toThrow('network');
  fetch
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(null, { status: 200 }));
  await expect(probeStore(env)).rejects.toThrow('STAGING_HEALTH_CHECK_FAILED');
  fetch
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ status: 'error' }));
  await expect(probeStore(env)).rejects.toThrow('STAGING_READINESS_INVALID');
});
test('rejects unexpected origins before sending credentials', async () => {
  const fetch = jest.spyOn(globalThis, 'fetch');
  await expect(probeStore({ ...env, PROBE_ORIGIN: 'https://attacker.test' })).rejects.toThrow();
  expect(fetch).not.toHaveBeenCalled();
});

test('account preview probes public landing and closed catalog without sending credentials', async () => {
  const fetch = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 204 }))
    .mockResolvedValueOnce(new Response('under construction', { status: 200 }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }));
  await probeStore({
    APP_ENV: 'staging',
    PROBE_ORIGIN: 'https://goodlittlethings.cc',
    STAGING_ACCESS_MODE: 'accounts',
  });
  expect(fetch).toHaveBeenNthCalledWith(
    3,
    'https://goodlittlethings.cc/api/products',
    expect.objectContaining({ headers: {} }),
  );
});
test.each([{ STAGING_USERNAME: undefined }, { STAGING_PASSWORD: undefined }])(
  'legacy monitor requires credentials %s',
  async (missing) => {
    const fetch = jest.spyOn(globalThis, 'fetch');
    await expect(probeStore({ ...env, ...missing })).rejects.toThrow(
      'STAGING_PROBE_CREDENTIALS_REQUIRED',
    );
    expect(fetch).not.toHaveBeenCalled();
  },
);
