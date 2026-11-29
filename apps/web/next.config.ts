import type { NextConfig } from 'next';
const config: NextConfig = {
  transpilePackages: ['@magic/contracts', '@magic/api-client', '@magic/ui'],
};
export default config;
