import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Keep the floating page navigation clear in local previews.
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  transpilePackages: ['@bubbles/ui', '@bubbles/footer', '@bubbles/theme'],
};

export default nextConfig;
