import type { Language, SitePage } from '@/data/languages';
import type { LegalApp } from '@bubbles/footer/legal';
import type { ReactNode } from 'react';

import Link from 'next/link';

import { legalApps } from '@bubbles/footer/legal';
import { ArrowLeft, AtSign, LockKeyhole } from 'lucide-react';

import { LogbookSketch } from '@/components/logbook-sketch';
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
  app,
}: {
  children: ReactNode;
  language: Language;
  page: Exclude<SitePage, 'home'>;
  app?: LegalApp;
}) {
  const [dictionary, content] = await Promise.all([
    getDictionary(language),
    getWebsiteContent(language),
  ]);
  const Icon = page === 'privacy' ? LockKeyhole : AtSign;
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
        privacyApp={app}
      />
      <main id="inhalt" className="legal wrap">
        <Link href={paths[language].home} className="text-link">
          <ArrowLeft className="arrow-back" aria-hidden />{' '}
          {dictionary.navigation.back}
        </Link>
        <div className="legal-heading">
          <div>
            <h1>
              {dictionary.footer[page]}
              <span aria-hidden="true">.</span>
            </h1>
            <p>
              {app
                ? legalApps[app]
                : page === 'privacy'
                  ? 'mrbubbles-src.dev'
                  : 'Bubbles-Verse'}
            </p>
          </div>
          <div className="legal-orbit" aria-hidden="true">
            <Icon strokeWidth={1.5} />
            <LogbookSketch motif="orbit" />
          </div>
        </div>
        {children}
      </main>
      <SiteFooter language={language} labels={dictionary.footer} />
    </>
  );
}
