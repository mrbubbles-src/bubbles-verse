import {
  documentHeaders,
  indexLink,
  missingMarkdown,
  varyDocument,
} from '@/data/documents';
import { isLanguage, languages, paths } from '@/data/languages';
import { profileMarkdown } from '@/data/markdown';
import { siteUrl } from '@/data/profile';
import { getWebsiteContent } from '@/data/website-content';
import { getDictionary } from '@/i18n/dictionaries';

/** Prebuild both representations without reading host, cookies or headers. */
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
  const [copy, content] = await Promise.all([
    getDictionary(lang),
    getWebsiteContent(lang),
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
