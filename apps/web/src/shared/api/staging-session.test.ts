import {
  createStagingSession,
  validStagingSession,
  stagingSessionSeconds,
} from './staging-session';

const env = { STAGING_USERNAME: 'reviewer', STAGING_PASSWORD: 'long-isolated-staging-password' };
const now = 1_800_000_000_000;
test('signed staging session expires without sliding and rotates with credentials', () => {
  expect(() => createStagingSession({})).toThrow('Missing staging signing key');
  const token = createStagingSession(env, now);
  expect(validStagingSession(token, env, now)).toBe(true);
  expect(validStagingSession(token, env, now + stagingSessionSeconds * 1000)).toBe(false);
  expect(validStagingSession(token, env, now - 1000)).toBe(false);
  expect(validStagingSession(token, { ...env, STAGING_USERNAME: 'other' }, now)).toBe(false);
  expect(
    validStagingSession(token, { ...env, STAGING_PASSWORD: env.STAGING_PASSWORD + 'x' }, now),
  ).toBe(false);
  expect(validStagingSession(createStagingSession(env), env)).toBe(true);
});
test('rejects missing configuration, malformed or forged staging sessions', () => {
  for (const config of [
    {},
    { STAGING_USERNAME: 'reviewer' },
    { ...env, STAGING_PASSWORD: 'short' },
  ])
    expect(validStagingSession(undefined, config, now)).toBe(false);
  for (const value of [undefined, '', 'invalid', '1800000001.' + 'a'.repeat(64)])
    expect(validStagingSession(value, env, now)).toBe(false);
});
