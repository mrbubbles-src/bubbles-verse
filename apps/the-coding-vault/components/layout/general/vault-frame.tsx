import type { Language } from '@bubbles/ui/lib/languages';
import type { ReactNode } from 'react';

import { Footer } from '@bubbles/footer';

import Navbar from './navbar';

/** Keep the sidebar outside the shared page frame. Articles use a narrower measure. */
export function VaultFrame({
  language,
  children,
  reading = false,
}: {
  language: Language;
  children: ReactNode;
  reading?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <Navbar />
      <main
        className="bubbles-frame flex flex-1 flex-col py-(--page-start) data-reading:max-w-4xl"
        data-reading={reading || undefined}>
        {children}
      </main>
      <Footer app="the-coding-vault" language={language} />
    </div>
  );
}
