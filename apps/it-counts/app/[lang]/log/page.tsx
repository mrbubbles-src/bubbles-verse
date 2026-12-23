import { metadataFor } from '@/lib/social';

import Link from 'next/link';

import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  return metadataFor('log', (await getCopy()).language);
}

/**
 * Keeps the legacy `/log` route friendly while dashboard logging now happens
 * inline through the Story 2.2 bottom-sheet flow.
 */
export default async function LogPage() {
  const { t, href } = await getCopy();

  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col items-center justify-center px-4">
      <h1 className="mb-4">{t('Log Activity')}</h1>
      <p className="text-center text-muted-foreground">
        {t('Duration logging now opens directly from the dashboard.')}
      </p>
      <Link href={href()} className="touch-hitbox mt-6 text-primary underline">
        {t('Back to dashboard')}
      </Link>
    </main>
  );
}
