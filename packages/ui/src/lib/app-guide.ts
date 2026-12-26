import type { Language } from './languages';
import { isLanguage } from './languages';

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
