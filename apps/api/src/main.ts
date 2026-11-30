import 'reflect-metadata';
import 'dotenv/config';
import { bootstrap } from './bootstrap';
import { runtimeConfig } from './runtime-config';

const config = runtimeConfig(process.env);
void bootstrap(config.port, config.origin, config.host).catch(() => {
  console.error(JSON.stringify({ event: 'startup_failed' }));
  process.exitCode = 1;
});
