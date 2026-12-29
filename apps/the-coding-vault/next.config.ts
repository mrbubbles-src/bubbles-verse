import type { NextConfig } from 'next';

import { withSocialCards } from '@bubbles/social-cards/prepare';
import { appGuideRedirects } from '@bubbles/ui/lib/app-guide';
import { appIconHeaders } from '@bubbles/ui/lib/app-icon-headers';
import createMDX from '@next/mdx';

const nextConfig: NextConfig = {
  redirects: appGuideRedirects,
  headers: appIconHeaders,
  // next-cloudinary passes this string to a truthiness check, where even "false" opts in.
  env: {
    NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN:
      process.env.NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN === 'true' ? 'true' : '',
  },
  transpilePackages: [
    '@bubbles/cloudinary',
    '@bubbles/social-cards',
    '@bubbles/theme',
    '@bubbles/ui',
  ],
  pageExtensions: ['js', 'jsx', 'md', 'mdx', 'ts', 'tsx'],
  reactStrictMode: true,
  poweredByHeader: false,
  typedRoutes: true,
  experimental: {
    mdxRs: {
      mdxType: 'gfm',
    },
  },
};

const withMDX = createMDX({
  // Add markdown plugins here, as desired
  extension: /\.mdx?$/,
});
export default withSocialCards(withMDX(nextConfig), {
  mascot: 'public/images/vaulty.png',
});
