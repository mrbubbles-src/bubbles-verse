import type { Language, SitePage } from '@/data/languages';
import type { LegalApp } from '@bubbles/footer/legal';
import type { ReactNode } from 'react';

import Link from 'next/link';

import { legalApps } from '@bubbles/footer/legal';
import { ArrowLeft, AtSign, LockKeyhole } from 'lucide-react';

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
            <svg viewBox="0 0 160 108" fill="none" stroke="currentColor">
              <ellipse
                cx="80"
                cy="54"
                rx="76"
                ry="33"
                transform="rotate(-23 80 54)"
                strokeDasharray="3 5"
              />
              <circle cx="80" cy="54" r="44" />
              <path
                d="M119 14q0 11 10 11-10 0-10 11 0-11-10-11 10 0 10-11ZM32 57q0 6 6 6-6 0-6 6 0-6-6-6 6 0 6-6Z"
                fill="currentColor"
              />
              <circle cx="22" cy="92" r="3" fill="currentColor" />
              <circle cx="143" cy="63" r="2" fill="currentColor" />
            </svg>
          </div>
        </div>
        {children}
      </main>
      <SiteFooter language={language} labels={dictionary.footer} />
    </>
  );
}
