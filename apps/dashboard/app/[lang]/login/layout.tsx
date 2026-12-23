import type { Language } from '@bubbles/ui/lib/languages';
import type { ReactNode } from 'react';

import { cacheLife } from 'next/cache';

import { Footer } from '@bubbles/footer';

import { getCopy } from '@/i18n/server';

/** Cache only public credits and the year. Keep OAuth state in the uncached page. */
async function LoginFooter({ language }: { language: Language }) {
  'use cache';
  cacheLife('hours');
  return <Footer app="dashboard" language={language} />;
}

export default async function LoginLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { language } = await getCopy();
  return (
    <div className="flex min-h-dvh flex-col">
      {children}
      <LoginFooter language={language} />
    </div>
  );
}
