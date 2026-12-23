import type { Language } from '@/data/languages';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ThemeProvider } from '@bubbles/theme';
import { config } from '@fortawesome/fontawesome-svg-core';

import { InteractionMotion } from '@/components/interaction-motion';
import { SkyMotionProvider } from '@/components/sky-motion';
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

/** Renders the translated root document, including the initial theme and transition opt-in. */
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
      data-scroll-behavior="smooth"
      suppressHydrationWarning>
      <body id="oben" tabIndex={-1}>
        {/* React hoists the opt-in into the head. Next may still be streaming
            the header when the browser prepares its first snapshot. */}
        <style href="language-transition" precedence="website">{`
          @media (prefers-reduced-motion: no-preference) {
            @supports selector(:active-view-transition-type(language)) {
              @view-transition { navigation: auto; types: language; }
            }
          }
        `}</style>
        <link
          rel="expect"
          // eslint-disable-next-line react/no-unknown-property -- The plugin lacks the standard link[rel=expect] blocking attribute.
          blocking="render"
          href="#site-header"
          media="(prefers-reduced-motion: no-preference)"
        />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          storageKey="website-theme">
          <InteractionMotion>
            <SkyMotionProvider>{children}</SkyMotionProvider>
          </InteractionMotion>
        </ThemeProvider>
      </body>
    </html>
  );
}
