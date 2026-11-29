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
