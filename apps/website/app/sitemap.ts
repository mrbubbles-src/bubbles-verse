import type { MetadataRoute } from 'next';

import { indexingEnabled } from '@/data/discovery';
import { languages, paths } from '@/data/languages';
import { siteUrl } from '@/data/profile';

/** Only the two canonical profiles are indexable. Update the date with editorial changes. */
export default function sitemap(): MetadataRoute.Sitemap {
  if (!indexingEnabled()) return [];
  return languages.map((language) => ({
    url: siteUrl(paths[language].home),
    lastModified: '2026-12-12',
    alternates: {
      languages: {
        de: siteUrl(paths.de.home),
        en: siteUrl(paths.en.home),
        'x-default': siteUrl('/'),
      },
    },
  }));
}
