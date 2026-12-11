import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { ThemeProvider } from '@bubbles/theme';
import { config } from '@fortawesome/fontawesome-svg-core';

import './globals.css';

config.autoAddCss = false;

export const metadata: Metadata = {
  title: 'Manuel Fahrenholz',
  appleWebApp: { title: 'mrbubbles-src' },
  description:
    'Meine persönliche Website über Webentwicklung, Unterricht und eigene Projekte.',
};

/** Provides the German document and shared typography for all website routes. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" className="dark" suppressHydrationWarning>
      <body>
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          storageKey="website-theme">
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
