import { notFound } from 'next/navigation';
import { lang } from 'next/root-params';

import { HomePage } from '@/components/home-page';
import { getDictionary, routeLanguage } from '@/i18n/dictionaries';

export const metadata = { robots: { index: false, follow: false } };

/** A local look at the first deploy. No project credentials, fixtures or edits. */
export default async function EmptyPreview() {
  if (process.env.NODE_ENV !== 'development') notFound();
  const language = routeLanguage(await lang());
  const dictionary = await getDictionary(language);
  const reference = language === 'en' ? await getDictionary('de') : undefined;
  return (
    <HomePage
      language={language}
      dictionary={dictionary}
      referenceIntro={reference?.intro}
      content={{ projects: [], career: [], mascots: [] }}
      emptyPreview
    />
  );
}
