import type { NextConfig } from 'next';

import { withSocialCards } from '@bubbles/social-cards/prepare';
import { appGuideRedirects } from '@bubbles/ui/lib/app-guide';

const nextConfig: NextConfig = {
  redirects: appGuideRedirects,
  transpilePackages: ['@bubbles/social-cards', '@bubbles/ui', '@bubbles/theme'],
  reactCompiler: true,
};

export default withSocialCards(nextConfig, {
  mascot: 'public/images/dotty.webp',
});
