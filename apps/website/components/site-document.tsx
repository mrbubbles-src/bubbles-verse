import type { Language } from '@/data/languages';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ThemeProvider } from '@bubbles/theme';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { config } from '@fortawesome/fontawesome-svg-core';

import { InteractionMotion } from '@/components/interaction-motion';
import { profile, profileTitle } from '@/data/profile';

import '@/app/globals.css';
import '@/app/logbook.css';

config.autoAddCss = false;

/** Creates route-wide identity and search copy without reading request headers. */
export function documentMetadata(description: string): Metadata {
  return {
    title: profileTitle,
    metadataBase: new URL(profile.origin),
    appleWebApp: { title: 'mrbubbles-src' },
    description,
  };
}

/** Renders the translated root document, including the initial theme. */
export function SiteDocument({
  children,
  language,
}: {
  children: ReactNode;
  language: Language;
}) {
  return (
    <html
      lang={language}
      className="dark"
      style={{ viewTransitionName: 'root' }}
      data-scroll-behavior="smooth"
      suppressHydrationWarning>
      <body id="oben" tabIndex={-1}>
        <LanguageProvider language={language}>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem={false}
            storageKey="website-theme">
            <InteractionMotion>{children}</InteractionMotion>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
