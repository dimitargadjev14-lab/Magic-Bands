import { AccountScreen, ActionScreen } from '../../src/features/auth';
import { tokenSchema } from '@magic/contracts';

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const token = tokenSchema.safeParse(params.token);
  if (token.success && (params.mode === 'verify' || params.mode === 'reset'))
    return <ActionScreen mode={params.mode} token={token.data} />;
  return <AccountScreen />;
}
