import type { ReactNode } from 'react';

import Link from 'next/link';

import { ArrowLeft } from 'lucide-react';

import { SiteFooter } from '@/components/site-footer';
import { SiteHeader } from '@/components/site-header';

import './legal.css';

/** Keeps both legal documents on the paths already linked by the other apps. */
export default function LegalLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <a href="#inhalt" className="skip-link">
        Zum Inhalt
      </a>
      <SiteHeader />
      <main id="inhalt" className="legal wrap">
        <Link href="/" className="text-link">
          <ArrowLeft aria-hidden /> Zur Startseite
        </Link>
        {children}
      </main>
      <SiteFooter />
    </>
  );
}
