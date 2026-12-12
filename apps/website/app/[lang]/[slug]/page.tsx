import { notFound } from 'next/navigation';

import { Imprint } from '@/components/legal/imprint';
import { Privacy } from '@/components/legal/privacy';
import {
  legalPageFor,
  legalPages,
  pageMetadata,
  paths,
} from '@/data/languages';
import { getDictionary, routeLanguage } from '@/i18n/dictionaries';

type LegalProps = PageProps<'/[lang]/[slug]'>;

/** Generates only the two legal URLs belonging to the parent language. */
export function generateStaticParams({ params }: { params: { lang: string } }) {
  const localized = paths[routeLanguage(params.lang)];
  return legalPages.map((page) => ({
    slug: localized[page].slice(localized.home.length + 1),
  }));
}

/** Rejects foreign or unknown slugs instead of creating duplicates of a legal page. */
async function resolveLegalPage(params: LegalProps['params']) {
  const { lang, slug } = await params;
  const language = routeLanguage(lang);
  const page = legalPageFor(language, slug);
  if (!page) notFound();
  return { language, page };
}

/** Keeps titles, alternates and robots metadata paired with the legal content. */
export async function generateMetadata({ params }: LegalProps) {
  const { language, page } = await resolveLegalPage(params);
  const { footer } = await getDictionary(language);
  return pageMetadata(language, page, footer);
}

/** Renders the corresponding legal document with navigation in its own language. */
export default async function Page({ params }: LegalProps) {
  const { language, page } = await resolveLegalPage(params);
  return page === 'imprint' ? (
    <Imprint language={language} />
  ) : (
    <Privacy language={language} />
  );
}
