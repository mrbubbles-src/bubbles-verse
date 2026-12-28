import type { Metadata } from 'next';

import { brand, dashboard, dashboardOrigin } from '@/lib/social';

import { socialMetadata } from '@bubbles/social-cards/metadata';
import { ThemeProvider } from '@bubbles/theme';
import { LanguageProvider } from '@bubbles/ui/components/language-provider';
import { firaCode, montserrat, poppins } from '@bubbles/ui/fonts';
import { languageParams } from '@bubbles/ui/lib/languages';
import { Toaster } from '@bubbles/ui/shadcn/sonner';

import { getCopy } from '@/i18n/server';

import '@bubbles/ui/globals.css';
import '../dashboard.css';

export function generateStaticParams() {
  return [...languageParams];
}

export async function generateMetadata(): Promise<Metadata> {
  const { language, t, href } = await getCopy();
  return {
    ...socialMetadata({
      name: brand.name,
      copy: { ...dashboard, description: t(dashboard.description) },
      language,
      path: href(),
    }),
    metadataBase: dashboardOrigin(),
    robots: { index: false, follow: false },
    title: {
      default: 'Bubbles-Verse Dashboard',
      template: '%s | Bubbles-Verse Dashboard',
    },
  };
}

/**
 * Provides the shared document shell for the dashboard app.
 *
 * Use this layout for all routes under `app/`. It applies shared fonts, global
 * styles, theming, and toast support before rendering the active page.
 *
 * @param children Active route content rendered inside the app shell.
 * @returns The root HTML document for the dashboard app.
 */
export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { language } = await getCopy();
  return (
    <html
      lang={language}
      style={{ viewTransitionName: 'root' }}
      suppressHydrationWarning
      className={`${montserrat.variable} ${poppins.variable} ${firaCode.variable} antialiased`}>
      <head>
        <meta
          name="apple-mobile-web-app-title"
          content="Bubbles-Verse Dashboard"
        />
      </head>
      <body>
        <LanguageProvider language={language}>
          <ThemeProvider attribute="class" defaultTheme="dark">
            {children}
            <Toaster closeButton position="top-center" richColors />
          </ThemeProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
