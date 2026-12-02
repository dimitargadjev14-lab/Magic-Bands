import { headers } from 'next/headers';
jest.mock('next/headers', () => ({ headers: jest.fn().mockResolvedValue(new Headers()) }));
import AccountPage from './page';
import { AccountScreen, ActionScreen } from '../../src/features/auth';
test.each([{}, { mode: 'verify', token: 'bad' }, { mode: 'unknown', token: 'a'.repeat(64) }])(
  'invalid/no action renders normal account page',
  async (params) => {
    expect((await AccountPage({ searchParams: Promise.resolve(params) })).type).toBe(AccountScreen);
  },
);
test.each(['verify', 'reset'])(
  'valid action %s passes validated token to the screen',
  async (mode) => {
    const page = await AccountPage({
      searchParams: Promise.resolve({ mode, token: 'a'.repeat(64) }),
    });
    expect(page.type).toBe(ActionScreen);
    expect(page.props).toEqual({ mode, token: 'a'.repeat(64) });
  },
);

test('preview account excludes guest claim and registration', async () => {
  jest.mocked(headers).mockResolvedValue(new Headers({ 'x-magic-preview': '1' }) as never);
  const page = await AccountPage({ searchParams: Promise.resolve({}) });
  expect(page.props.preview).toBe(true);
  expect(page.props.children).toBe(false);
});
