import type { MetadataRoute } from 'next';

import { indexingEnabled } from '@/data/discovery';
import { siteUrl } from '@/data/profile';

/** Keep all crawlers on the same publication policy, including search and assistant bots. */
export default function robots(): MetadataRoute.Robots {
  if (!indexingEnabled()) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: siteUrl('/sitemap.xml'),
  };
}
