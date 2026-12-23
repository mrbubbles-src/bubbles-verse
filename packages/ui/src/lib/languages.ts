/** The URL is the only language preference. Account and content identifiers stay untouched. */
export type Language = 'de' | 'en';
export const languageParams = [{ lang: 'de' }, { lang: 'en' }] as const;
export function isLanguage(value: unknown): value is Language {
  return value === 'de' || value === 'en';
}

export function withoutLanguage(path: string) {
  return path.replace(/^\/(?:de|en)(?=\/|$)/, '') || '/';
}

/** Prefix internal app pages. Never pass an API, asset or callback URL here. */
export function localPath(
  language: Language,
  path = '/'
): `/${Language}${string}` {
  const relative = withoutLanguage(path);
  return `/${language}${relative === '/' ? '' : relative}`;
}

/** Keep known UI messages type checked, including reordered placeholders.
 * Dynamic labels are for existing UI catalogs, never names or user-supplied content. */
export function createCopy<Messages extends Record<string, string>>(
  base: Language,
  translations: Messages
) {
  function forLanguage(language: Language) {
    function label(source: string, ...args: (number | string)[]) {
      const message =
        language !== base && Object.hasOwn(translations, source)
          ? (translations[source] ?? source)
          : source;
      if (!args.length) return message;
      return message.replace(/\{(\d+)\}/g, (token, index: string) =>
        String(args[Number(index)] ?? token)
      );
    }
    return {
      language,
      locale: language === 'de' ? 'de-DE' : 'en-GB',
      href: (path?: string) => localPath(language, path),
      label,
      t: label as (
        key: keyof Messages & string,
        ...args: (number | string)[]
      ) => string,
    };
  }
  return { de: forLanguage('de'), en: forLanguage('en') };
}
