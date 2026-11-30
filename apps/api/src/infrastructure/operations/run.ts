import { backupDatabase } from './backup';
import { probeStore } from './probe';

export async function runOperation(env: Record<string, string | undefined>) {
  try {
    if (env.OPERATION === 'backup') {
      const result = await backupDatabase(env);
      process.stdout.write(JSON.stringify({ event: 'backup_verified', ...result }) + '\n');
    } else if (env.OPERATION === 'probe') {
      await probeStore(env);
      process.stdout.write(JSON.stringify({ event: 'staging_probe_ok' }) + '\n');
    } else throw new Error('UNKNOWN_OPERATION');
    return 0;
  } catch {
    // Never log raw pg_dump, S3 or HTTP errors: they can include credentials or data.
    console.error(JSON.stringify({ event: 'operations_failed' }));
    return 1;
  }
}
