import type { Metadata } from 'next';

import { metadataFor } from '@/lib/social';

import './it-counts.css';

import { Footer } from '@bubbles/footer';
import { ThemeProvider } from '@bubbles/theme';
import { firaCode, montserrat, poppins } from '@bubbles/ui/fonts';

import { BottomNav } from '@/components/global/bottom-nav';
import Header from '@/components/global/header';
import { LogEntrySheet } from '@/components/logging/log-entry-sheet';
import { ServiceWorkerRegistration } from '@/components/shared/service-worker-registration';
import { StoreHydrator } from '@/components/shared/store-hydrator';

const configuredSite = URL.parse(process.env.NEXT_PUBLIC_SITE_URL ?? '');
const metadataBase =
  configuredSite &&
  ['http:', 'https:'].includes(configuredSite.protocol) &&
  !configuredSite.username &&
  !configuredSite.password
    ? new URL(configuredSite.origin)
    : new URL('https://it-counts.mrbubbles-src.dev');

export const metadata: Metadata = {
  ...metadataFor(''),
  title: {
    default: 'It Counts',
    template: '%s · It Counts',
  },
  metadataBase,
  manifest: '/manifest.json',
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

/**
 * Provides the shared document shell for the It Counts app.
 * Imports global and app-local styles, applies shared font variables, and wraps
 * all routes with the shared theme provider.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en-GB"
      suppressHydrationWarning
      className={`${montserrat.variable} ${poppins.variable} ${firaCode.variable} antialiased`}>
      <head>
        <meta name="apple-mobile-web-app-title" content="It Counts" />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="dark">
          <ServiceWorkerRegistration />
          <StoreHydrator />
          <div className="flex min-h-svh flex-col bg-background">
            <Header />
            {children}
            <BottomNav />
            <Footer app="it-counts" language="en" />
            <LogEntrySheet />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
