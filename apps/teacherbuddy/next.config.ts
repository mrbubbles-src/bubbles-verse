import type { NextConfig } from 'next';

import { withSocialCards } from '@bubbles/social-cards/prepare';
import { appIconHeaders } from '@bubbles/ui/lib/app-icon-headers';

const nextConfig: NextConfig = {
  headers: appIconHeaders,
  /* config options here */
  transpilePackages: ['@bubbles/social-cards', '@bubbles/ui', '@bubbles/theme'],
  reactCompiler: process.env.NEXT_DISABLE_REACT_COMPILER !== '1',
};

export default withSocialCards(nextConfig, {
  mascot: 'public/images/teacherbuddy-icon-transparent.png',
});
