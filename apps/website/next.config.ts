import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  transpilePackages: ['@bubbles/ui', '@bubbles/footer', '@bubbles/theme'],
};

export default nextConfig;
