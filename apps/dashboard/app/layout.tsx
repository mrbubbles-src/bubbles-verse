import type { Metadata } from 'next';

import { brand, dashboard, dashboardOrigin } from '@/lib/social';

import { socialMetadata } from '@bubbles/social-cards/metadata';
import { ThemeProvider } from '@bubbles/theme';
import { firaCode, montserrat, poppins } from '@bubbles/ui/fonts';
import { Toaster } from '@bubbles/ui/shadcn/sonner';

import '@bubbles/ui/globals.css';
import './dashboard.css';

export const metadata: Metadata = {
  ...socialMetadata({ name: brand.name, copy: dashboard, language: 'de' }),
  metadataBase: dashboardOrigin(),
  robots: { index: false, follow: false },
  title: {
    default: 'Bubbles-Verse Dashboard',
    template: '%s | Bubbles-Verse Dashboard',
  },
};

/**
 * Provides the shared document shell for the dashboard app.
 *
 * Use this layout for all routes under `app/`. It applies shared fonts, global
 * styles, theming, and toast support before rendering the active page.
 *
 * @param children Active route content rendered inside the app shell.
 * @returns The root HTML document for the dashboard app.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="de"
      suppressHydrationWarning
      className={`${montserrat.variable} ${poppins.variable} ${firaCode.variable} antialiased`}>
      <head>
        <meta
          name="apple-mobile-web-app-title"
          content="Bubbles-Verse Dashboard"
        />
      </head>
      <body>
        <ThemeProvider attribute="class" defaultTheme="dark">
          {children}
          <Toaster closeButton position="top-center" richColors />
        </ThemeProvider>
      </body>
    </html>
  );
}
