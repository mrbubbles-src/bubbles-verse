import { lang } from 'next/root-params';

import { HomePage } from '@/components/home-page';
import { defaultLanguage, pageMetadata } from '@/data/languages';
import { getWebsiteContent } from '@/data/website-content';
import { getDictionary, routeLanguage } from '@/i18n/dictionaries';

// Language changes use a full document transition. A page-wide loading fallback
// would snapshot an empty region in place of the portrait and navigation.
export const instant = false;

/** Publishes localized canonical links, with the language detector as x-default. */
export async function generateMetadata() {
  const language = routeLanguage(await lang());
  const { footer } = await getDictionary(language);
  return pageMetadata(language, 'home', footer);
}

/** Loads translated UI and public editorial data independently for the same locale. */
export default async function Page() {
  const language = routeLanguage(await lang());
  const [dictionary, content, reference] = await Promise.all([
    getDictionary(language),
    getWebsiteContent(language),
    language === defaultLanguage ? undefined : getDictionary(defaultLanguage),
  ]);
  return (
    <HomePage
      language={language}
      dictionary={dictionary}
      content={content}
      referenceIntro={reference?.intro}
    />
  );
}
