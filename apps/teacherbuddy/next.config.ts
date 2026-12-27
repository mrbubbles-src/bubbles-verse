import type { NextConfig } from 'next';

import { withSocialCards } from '@bubbles/social-cards/prepare';
import { appGuideRedirects } from '@bubbles/ui/lib/app-guide';
import { appIconHeaders } from '@bubbles/ui/lib/app-icon-headers';

const nextConfig: NextConfig = {
  redirects: appGuideRedirects,
  headers: appIconHeaders,
  transpilePackages: ['@bubbles/social-cards', '@bubbles/ui', '@bubbles/theme'],
  reactCompiler: process.env.NEXT_DISABLE_REACT_COMPILER !== '1',
};

export default withSocialCards(nextConfig, {
  mascot: 'public/images/teacherbuddy-icon-transparent.png',
});
