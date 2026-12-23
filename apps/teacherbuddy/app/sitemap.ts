import type { MetadataRoute } from 'next';

import { ROUTE_PATHS } from '@/lib/page-meta';
import { resolveSiteUrl } from '@/lib/site-url';

import { languageParams, localPath } from '@bubbles/ui/lib/languages';

/**
 * Generates the XML sitemap entries for all top-level TeacherBuddy routes.
 * Next.js serves this metadata route automatically at `/sitemap.xml`.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = resolveSiteUrl();
  const lastModified = new Date();

  return ROUTE_PATHS.flatMap((path) =>
    languageParams.map(({ lang }) => ({
      url: new URL(localPath(lang, path), base).toString(),
      alternates: {
        languages: {
          de: new URL(localPath('de', path), base).href,
          en: new URL(localPath('en', path), base).href,
        },
      },
      lastModified,
      changeFrequency: 'weekly',
      priority: path === '/' ? 1 : 0.8,
    }))
  );
}
