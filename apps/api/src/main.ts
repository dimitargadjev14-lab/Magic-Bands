import 'reflect-metadata';
import 'dotenv/config';
import { bootstrap } from './bootstrap';
import { runtimeConfig } from './runtime-config';

const config = runtimeConfig(process.env);
void bootstrap(config.port, config.origin, config.host).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
