import { lang } from 'next/root-params';

import { HomePage } from '@/components/home-page';
import { profileJsonLd, profileMetadata } from '@/data/discovery';
import { defaultLanguage } from '@/data/languages';
import { getWebsiteContent } from '@/data/website-content';
import { getDictionary, routeLanguage } from '@/i18n/dictionaries';

// Language changes use a full document transition. A page-wide loading fallback
// would snapshot an empty region in place of the portrait and navigation.
export const instant = false;

/** Publishes localized canonical links, with the language detector as x-default. */
export async function generateMetadata() {
  const language = routeLanguage(await lang());
  return profileMetadata(language, await getDictionary(language));
}

/** Loads translated UI and public editorial data independently for the same locale. */
export default async function Page() {
  const language = routeLanguage(await lang());
  const [dictionary, content, reference] = await Promise.all([
    getDictionary(language),
    getWebsiteContent(language, process.env.NODE_ENV === 'development'),
    language === defaultLanguage
      ? undefined
      : Promise.all([
          getDictionary(defaultLanguage),
          getWebsiteContent(
            defaultLanguage,
            process.env.NODE_ENV === 'development'
          ),
        ]),
  ]);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: profileJsonLd(
            language,
            dictionary.description,
            content.career
          ),
        }}
      />
      <HomePage
        language={language}
        dictionary={dictionary}
        content={content}
        referenceIntro={
          reference && {
            ...reference[0].intro,
            text: reference[1].texts?.hero ?? reference[0].intro.text,
          }
        }
      />
    </>
  );
}
