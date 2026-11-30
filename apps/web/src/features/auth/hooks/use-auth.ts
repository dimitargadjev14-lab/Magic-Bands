'use client';
import { clearSessionDrafts } from '../../../shared/api/clear-session-drafts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLanguage } from '../../../shared/i18n/use-language';
import { useAuthContext } from './auth-provider';

export type AuthAction =
  | { kind: 'login' | 'register'; email: string; password: string }
  | { kind: 'reset'; email: string }
  | { kind: 'resend'; email: string }
  | { kind: 'verify'; token: string }
  | { kind: 'newPassword'; token: string; password: string }
  | { kind: 'logout' };
export function useAuth() {
  const { repository, store } = useAuthContext();
  const { locale } = useLanguage();
  const client = useQueryClient();
  async function clearPrivateQueries() {
    const filters = {
      predicate: (query: { queryKey: readonly unknown[] }) =>
        !['identity', 'store-settings', 'catalog'].includes(String(query.queryKey[0])),
    };
    await client.cancelQueries(filters);
    client.removeQueries(filters);
  }
  const profile = useQuery({
    queryKey: ['identity'],
    retry: false,
    refetchInterval: 60000,
    queryFn: async ({ signal }) => {
      const current = await repository.profile(signal);
      const uid = current ? `${current.id}:${current.role}` : null;
      if (store.getState().uid !== uid) await clearPrivateQueries();
      store.getState().setSession(uid);
      return current;
    },
  });
  const action = useMutation({
    mutationFn: async (input: AuthAction) => {
      if (input.kind === 'logout') {
        await repository.logout();
        clearSessionDrafts();
      } else if (input.kind === 'reset' || input.kind === 'resend')
        await repository[input.kind](input.email, locale);
      else if (input.kind === 'verify') await repository.verify(input.token);
      else if (input.kind === 'newPassword')
        await repository.newPassword(input.token, input.password);
      else if (input.kind === 'register')
        await repository.register(input.email, input.password, locale);
      else await repository.login(input.email, input.password);
      if (['login', 'logout', 'newPassword'].includes(input.kind)) {
        await client.cancelQueries({ queryKey: ['identity'] });
        await clearPrivateQueries();
        client.setQueryData(['identity'], null);
        await client.invalidateQueries({ queryKey: ['identity'] });
      }
      return input.kind;
    },
  });
  return {
    profile: profile.isError ? null : profile.data,
    signedIn: Boolean(!profile.isError && profile.data),
    ready: !profile.isPending,
    loading: profile.isPending,
    failed: profile.isError,
    pending: action.isPending,
    error: action.error,
    result: action.data,
    submit: action.mutate,
    clearResult: action.reset,
    refresh: profile.refetch,
  };
}
