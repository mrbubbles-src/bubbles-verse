import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import './globals.css';

export const metadata: Metadata = {
  title: 'Manuel Fahrenholz',
  description:
    'Meine persönliche Website über Webentwicklung, Unterricht und eigene Projekte.',
};

/** Provides the German document and shared typography for all website routes. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="de" className="dark">
      <body>{children}</body>
    </html>
  );
}
