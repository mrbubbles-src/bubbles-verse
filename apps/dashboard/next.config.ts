import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // next-cloudinary passes this string to a truthiness check, where even "false" opts in.
  env: {
    NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN:
      process.env.NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN === 'true' ? 'true' : '',
  },
  cacheComponents: true,
  partialPrefetching: false,
  cacheLife: {
    dashboard: {
      stale: 60,
      revalidate: 300,
      expire: 3600,
    },
  },
  transpilePackages: [
    '@bubbles/ai',
    '@bubbles/ai-ui',
    '@bubbles/cloudinary',
    '@bubbles/markdown-editor',
    '@bubbles/markdown-renderer',
    '@bubbles/theme',
    '@bubbles/ui',
    '@bubbles/website-content',
  ],
  reactCompiler: true,
};

export default nextConfig;
