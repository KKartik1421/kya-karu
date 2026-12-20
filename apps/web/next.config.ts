import type { NextConfig } from 'next';

const config: NextConfig = {
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@kyakaru/core'],
  reactStrictMode: true,
  poweredByHeader: false,
};

export default config;
