import type { Metadata } from 'next';

import { resolveSiteUrl } from '@/lib/site-url';
import { metadataFor } from '@/lib/social';

import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { languageParams } from '@bubbles/ui/lib/languages';

import { getCopy } from '@/i18n/server';

import '../it-counts.css';

import { Footer } from '@bubbles/footer';
import { ThemeProvider } from '@bubbles/theme';
import { montserrat, poppins } from '@bubbles/ui/fonts/text';

import { BottomNav } from '@/components/global/bottom-nav';
import Header from '@/components/global/header';
import { LogEntrySheet } from '@/components/logging/log-entry-sheet';
import { ServiceWorkerRegistration } from '@/components/shared/service-worker-registration';
import { StoreHydrator } from '@/components/shared/store-hydrator';

export function generateStaticParams() {
  return [...languageParams];
}
export async function generateMetadata(): Promise<Metadata> {
  return {
    ...metadataFor('', (await getCopy()).language),
    title: {
      default: 'It Counts',
      template: '%s · It Counts',
    },
    metadataBase: resolveSiteUrl(),
    manifest: '/manifest.json',
    other: { 'is-agentic-site-type': 'app' },
    icons: {
      icon: '/icon1.png',
      shortcut: '/favicon.ico',
      apple: '/apple-icon.png',
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'black-translucent',
      title: 'It Counts',
    },
  };
}

/**
 * Provides the shared document shell for the It Counts app.
 * Imports global and app-local styles, applies shared font variables, and wraps
 * all routes with the shared theme provider.
 */
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { language } = await getCopy();
  const { metadataBase: site, description } = await generateMetadata();
  return (
    <html
      lang={language}
      style={{ viewTransitionName: 'root' }}
      suppressHydrationWarning
      className={`${montserrat.variable} ${poppins.variable} antialiased`}>
      <head>
        <meta name="apple-mobile-web-app-title" content="It Counts" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: 'It Counts',
              description,
              inLanguage: language,
              url: site && new URL('/' + language, site).href,
              applicationCategory: 'HealthApplication',
              operatingSystem: 'Web',
            }).replaceAll('<', '\\u003c'),
          }}
        />
      </head>
      <body>
        <LanguageProvider language={language}>
          <ThemeProvider attribute="class" defaultTheme="dark">
            <ServiceWorkerRegistration />
            <StoreHydrator />
            <div className="flex min-h-svh flex-col bg-background [--page-inset:1rem]">
              <Header />
              {children}
              <BottomNav />
              <Footer app="it-counts" language={language} />
              <LogEntrySheet />
            </div>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
