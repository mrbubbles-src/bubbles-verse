import type { NextConfig } from 'next';

import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';

import { withSocialCards } from '@bubbles/social-cards/prepare';
import { appIconHeaders } from '@bubbles/ui/lib/app-icon-headers';

import { getPublicDashboardEnv } from './lib/env';

const nextConfig: NextConfig = {
  headers() {
    return [
      ...appIconHeaders(),
      {
        source: '/:path*',
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
  // next-cloudinary passes this string to a truthiness check, where even "false" opts in.
  env: {
    NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN:
      process.env.NEXT_PUBLIC_CLOUDINARY_PRIVATE_CDN === 'true' ? 'true' : '',
  },
  cacheComponents: true,
  partialPrefetching: false,
  // Reuse visited segments in this tab. The server still checks every request.
  experimental: { staleTimes: { dynamic: 300 } },
  cacheLife: {
    dashboard: {
      stale: 300,
      revalidate: 300,
      expire: 3600,
    },
  },
  transpilePackages: [
    '@bubbles/social-cards',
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

const configure = withSocialCards(nextConfig, {
  mascot: 'public/images/icon/bubbles-verse-dashboard-icon.png',
});

// Next typegen also uses the production build phase and needs no credentials.
export default async function dashboardConfig(phase: string) {
  if (phase === PHASE_PRODUCTION_BUILD && process.argv[2] === 'build') {
    getPublicDashboardEnv();
  }
  return configure(phase);
}
