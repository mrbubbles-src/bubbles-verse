import { lang } from 'next/root-params';

import { documentMetadata, SiteDocument } from '@/components/site-document';
import { languages } from '@/data/languages';
import { getDictionary, routeLanguage } from '@/i18n/dictionaries';

/** Prepares a complete HTML document for each supported language. */
export function generateStaticParams() {
  return languages.map((lang) => ({ lang }));
}

/** Sets the site description in the language selected by the URL. */
export async function generateMetadata() {
  const dictionary = await getDictionary(routeLanguage(await lang()));
  return documentMetadata(dictionary.description);
}

/** Shares one App Router layout while preserving the correct HTML language before hydration. */
export default async function RootLayout({ children }: LayoutProps<'/[lang]'>) {
  return (
    <SiteDocument language={routeLanguage(await lang())}>
      {children}
    </SiteDocument>
  );
}
