import type { Metadata } from 'next';

import { Geist, Geist_Mono } from 'next/font/google';
import { cookies } from 'next/headers';

import '@bubbles/ui/globals.css';

import { Footer } from '@bubbles/footer';
import { ThemeProvider } from '@bubbles/theme';
import { Toaster } from '@bubbles/ui/shadcn/sonner';

import AppShell from '@/components/app-shell';
import PrivacyNotice from '@/components/privacy-notice';
import { AppStoreProvider } from '@/context/app-store';
import Logo from '@/public/images/teacherbuddy-logo.png';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

const site = URL.parse(process.env.NEXT_PUBLIC_SITE_URL ?? '');
const metadataBase =
  site &&
  (site.protocol === 'https:' || site.protocol === 'http:') &&
  !site.username &&
  !site.password
    ? site
    : new URL('https://teacherbuddy.mrbubbles-src.dev');

export const metadata: Metadata = {
  metadataBase,
  title: {
    template: '%s | TeacherBuddy',
    default: 'TeacherBuddy — Free Classroom Tools for Teachers',
  },
  description:
    'Manage students, run quizzes, and organize class activities in one place.',
  openGraph: {
    siteName: 'TeacherBuddy',
    images: [
      {
        url: '/api/og',
        width: 1200,
        height: 630,
        alt: 'TeacherBuddy — free classroom management dashboard',
      },
    ],
    type: 'website',
    locale: 'en_GB',
  },
  twitter: {
    card: 'summary_large_image',
    images: ['/api/og'],
    creator: '@_MstrBubbles',
  },
  other: { 'apple-mobile-web-app-title': 'TeacherBuddy' },
};

// Encode once so the schema stays inert inside the script element.
const applicationJsonLd = JSON.stringify({
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'TeacherBuddy',
  description: metadata.description,
  url: metadataBase.origin,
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

  return (
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: applicationJsonLd,
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <ThemeProvider attribute="class" defaultTheme="dark">
          <AppStoreProvider>
            <AppShell
              defaultSidebarOpen={defaultSidebarOpen}
              footer={
                <Footer
                  image={{
                    src: Logo,
                    alt: 'TeacherBuddy logo — classroom tools for teachers',
                    width: 895,
                    height: 372,
                  }}
                  links={[
                    {
                      label: 'Privacy Policy',
                      href: 'https://mrbubbles-src.dev/de/impressum',
                    },
                    {
                      label: 'Legal Notice',
                      href: 'https://mrbubbles-src.dev/de/datenschutz',
                    },
                  ]}>
                  <p className="text-center">
                    Source code:{' '}
                    <a
                      href="https://github.com/mrbubbles-src/teacherbuddy"
                      target="_blank"
                      rel="noreferrer"
                      className="touch-hitbox text-primary hover:text-primary/70">
                      TeacherBuddy
                    </a>
                  </p>
                </Footer>
              }>
              {children}
            </AppShell>
            <PrivacyNotice />
            <Toaster closeButton position="bottom-center" />
          </AppStoreProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
