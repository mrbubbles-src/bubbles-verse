import type { ReactNode } from 'react';

import { cacheLife } from 'next/cache';

import { Footer } from '@bubbles/footer';

/** Cache only public credits and the year. Keep OAuth state in the uncached page. */
async function LoginFooter() {
  'use cache';
  cacheLife('hours');
  return <Footer app="dashboard" />;
}

export default function LoginLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      {children}
      <LoginFooter />
    </div>
  );
}
