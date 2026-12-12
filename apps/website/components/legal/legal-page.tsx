import type { Language, SitePage } from '@/data/languages';
import type { ReactNode } from 'react';

import Link from 'next/link';

import { ArrowLeft } from 'lucide-react';

import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';
import { paths } from '@/data/languages';
import { getWebsiteContent, visibleSections } from '@/data/website-content';
import { getDictionary } from '@/i18n/dictionaries';

import '@/app/legal.css';

/** Links back to the matching homepage and the translation of this specific document. */
export async function LegalPage({
  children,
  language,
  page,
}: {
  children: ReactNode;
  language: Language;
  page: Exclude<SitePage, 'home'>;
}) {
  const [dictionary, content] = await Promise.all([
    getDictionary(language),
    getWebsiteContent(language),
  ]);
  return (
    <>
      <a href="#inhalt" className="skip-link">
        {dictionary.navigation.skip}
      </a>
      <SiteHeader
        language={language}
        labels={dictionary.navigation}
        available={visibleSections(content)}
        page={page}
      />
      <main id="inhalt" className="legal wrap">
        <Link href={paths[language].home} className="text-link">
          <ArrowLeft className="arrow-back" aria-hidden />{' '}
          {dictionary.navigation.back}
        </Link>
        {children}
      </main>
      <SiteFooter language={language} labels={dictionary.footer} />
    </>
  );
}
