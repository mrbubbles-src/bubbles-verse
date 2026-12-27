import { resolveSiteUrl } from '@/lib/site-url';

import { publicRobots } from '@bubbles/ui/lib/sitemap';

export default function robots() {
  return publicRobots(resolveSiteUrl());
}
