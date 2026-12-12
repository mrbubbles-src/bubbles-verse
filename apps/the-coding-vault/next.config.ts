import createMDX from '@next/mdx';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // next-cloudinary passes this string to a truthiness check, where even "false" opts in.
  env: {
    NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN:
      process.env.NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN === 'true' ? 'true' : '',
  },
  transpilePackages: ['@bubbles/ui'],
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  experimental: {
    useCache: true,
    mdxRs: {
      mdxType: 'gfm',
    },
  },
};

const withMDX = createMDX({
  // Add markdown plugins here, as desired
  extension: /\.mdx?$/,
});
export default withMDX(nextConfig);
