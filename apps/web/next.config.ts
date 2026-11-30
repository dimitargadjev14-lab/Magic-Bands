import type { NextConfig } from 'next';
import { apiRewrites } from './src/shared/api/api-rewrites';
const config: NextConfig = {
  rewrites: apiRewrites,
  transpilePackages: ['@magic/contracts', '@magic/api-client', '@magic/ui'],
};
export default config;
