import type { Metadata } from 'next';

import { metadataFor } from '@/lib/social';

import { Geist, Geist_Mono } from 'next/font/google';
import { cookies } from 'next/headers';

import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { languageParams } from '@bubbles/ui/lib/languages';

import { getCopy } from '@/i18n/server';

import '@bubbles/ui/globals.css';

import { resolveSiteUrl } from '@/lib/site-url';

import { Footer } from '@bubbles/footer';
import { ThemeProvider } from '@bubbles/theme';
import { Toaster } from '@bubbles/ui/shadcn/sonner';

import AppShell from '@/components/app-shell';
import PrivacyNotice from '@/components/privacy-notice';
import { AppStoreProvider } from '@/context/app-store';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const metadataBase = resolveSiteUrl();

export function generateStaticParams() {
  return [...languageParams];
}
export async function generateMetadata(): Promise<Metadata> {
  const { language, t } = await getCopy();
  return {
    ...metadataFor('', language),
    metadataBase,
    title: {
      template: '%s | TeacherBuddy',
      default: t('TeacherBuddy — Free Classroom Tools for Teachers'),
    },
    other: {
      'apple-mobile-web-app-title': 'TeacherBuddy',
      'is-agentic-site-type': 'app',
    },
  };
}

// Encode once so the schema stays inert inside the script element.
function applicationJsonLd(language: 'de' | 'en') {
  const metadata = metadataFor('', language);
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'TeacherBuddy',
    description: metadata.description,
    url: new URL('/' + language, metadataBase).href,
    inLanguage: language,
    applicationCategory: 'EducationalApplication',
    applicationSubCategory: 'Classroom Management',
    operatingSystem: 'Web',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'EUR',
    },
  })
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
}

/**
 * Renders the shared HTML shell and providers for all application routes.
 * Wrap page content in this layout so theme, state, sidebar, and footer stay consistent.
 */
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const sidebarCookieValue =
    cookieStore.get('teacherbuddy_sidebar_state')?.value ??
    cookieStore.get('sidebar_state')?.value ??
    cookieStore.get('teacherbuddy:sidebar_state')?.value;
  const defaultSidebarOpen =
    sidebarCookieValue === undefined ? true : sidebarCookieValue === 'true';

  const { language } = await getCopy();
  return (
    <html
      lang={language}
      style={{ viewTransitionName: 'root' }}
      suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: applicationJsonLd(language),
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <LanguageProvider language={language}>
          <ThemeProvider attribute="class" defaultTheme="dark">
            <AppStoreProvider>
              <AppShell
                defaultSidebarOpen={defaultSidebarOpen}
                footer={<Footer app="teacherbuddy" language={language} />}>
                {children}
              </AppShell>
              <PrivacyNotice />
              <Toaster closeButton position="bottom-center" />
            </AppStoreProvider>
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
