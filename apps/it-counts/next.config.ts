import type { NextConfig } from 'next';

import { withSocialCards } from '@bubbles/social-cards/prepare';

const nextConfig: NextConfig = {
  /* config options here */
  transpilePackages: ['@bubbles/social-cards', '@bubbles/ui', '@bubbles/theme'],
  reactCompiler: true,
};

export default withSocialCards(nextConfig, {
  mascot: 'public/images/dotty.webp',
});
