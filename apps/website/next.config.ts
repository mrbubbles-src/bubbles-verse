import type { NextConfig } from 'next';

import { withSocialCards } from '@bubbles/social-cards/prepare';
import { appIconHeaders } from '@bubbles/ui/lib/app-icon-headers';

const nextConfig: NextConfig = {
  headers: appIconHeaders,
  // Keep the floating page navigation clear in local previews.
  devIndicators: false,
  allowedDevOrigins: ['website.mrbubbles.test'],
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  transpilePackages: [
    '@bubbles/ui',
    '@bubbles/footer',
    '@bubbles/social-cards',
    '@bubbles/theme',
    '@bubbles/website-content',
  ],
};

export default withSocialCards(nextConfig, {
  portrait: 'public/images/manuel.jpg',
  skyline: 'public/images/koeln-abend.webp',
  logo: 'public/images/bubbles-logo-full.webp',
  icon: 'public/images/bubbles-icon.webp',
});
