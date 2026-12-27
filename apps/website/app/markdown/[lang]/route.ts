import { connection } from 'next/server';

import {
  documentHeaders,
  indexLink,
  missingMarkdown,
  varyDocument,
} from '@/data/documents';
import { isLanguage, languages, paths } from '@/data/languages';
import { profileMarkdown } from '@/data/markdown';
import { siteUrl } from '@/data/profile';
import { getMarkdownContent } from '@/data/website-content';
import { getDictionary } from '@/i18n/dictionaries';

/** Keep both supported language paths known to the build. */
export function generateStaticParams() {
  return languages.map((lang) => ({ lang }));
}

/** Serve only known language profiles, with the original HTML page as canonical. */
export async function GET(
  _request: Request,
  context: RouteContext<'/markdown/[lang]'>
) {
  const { lang } = await context.params;
  if (!isLanguage(lang)) return missingMarkdown();
  // The short feed outage cache cannot participate in a static route regeneration.
  await connection();
  const [copy, content] = await Promise.all([
    getDictionary(lang),
    getMarkdownContent(lang),
  ]);
  return new Response(profileMarkdown(lang, copy, content), {
    headers: {
      ...documentHeaders,
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Language': lang,
      'X-Content-Type-Options': 'nosniff',
      Link: `<${siteUrl(paths[lang].home)}>; rel="canonical", ${indexLink}`,
      // The bare entry point also negotiates language before reaching this route.
      Vary: varyDocument + ', Accept-Language',
    },
  });
}
