import type { Language } from './languages';
import { isLanguage, languageParams } from './languages';

/** Build a separate Markdown document from the app's public copy only. */
export function appGuide(lang: string, render: (language: Language) => string) {
  if (!isLanguage(lang)) return new Response(null, { status: 404 });
  return new Response(render(lang).trim() + '\n', {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Language': lang,
      'X-Robots-Tag': 'noindex',
    },
  });
}

/** A static index.md can take precedence over a dynamic language home on Vercel. */
export function appGuideRedirects() {
  return languageParams.map(({ lang }) => ({
    source: '/' + lang + '/index.md',
    destination: '/' + lang + '/guide.md',
    permanent: true,
  }));
}
