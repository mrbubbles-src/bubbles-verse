import type { MetadataRoute } from 'next';

import { languageParams, localPath } from './languages';

/** Never advertise a hosted preview as a source of canonical URLs. */
export function isPreview() {
  return [
    process.env.VERCEL_ENV,
    process.env.VERCEL_TARGET_ENV,
    process.env.CONTEXT,
  ].some((stage) => Boolean(stage && stage !== 'production'));
}

export function publicRobots(base: URL): MetadataRoute.Robots {
  if (isPreview()) return { rules: { userAgent: '*', disallow: '/' } };
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: new URL('/sitemap.xml', base).href,
  };
}

/** Mirror each public page's canonical and reciprocal language links. */
export function localizedSitemap(
  base: URL,
  paths: Iterable<string>
): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = [];
  for (const path of paths) {
    const languages = {
      de: new URL(localPath('de', path), base).href,
      en: new URL(localPath('en', path), base).href,
    };
    for (const { lang } of languageParams) {
      entries.push({ url: languages[lang], alternates: { languages } });
    }
  }
  return entries;
}
