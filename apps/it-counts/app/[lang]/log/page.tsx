import { metadataFor } from '@/lib/social';

import Link from 'next/link';

import MainWrapper from '@/components/global/main-wrapper';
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
    <MainWrapper>
      <h1 className="font-heading text-2xl font-extrabold tracking-tight">
        {t('Log Activity')}
      </h1>
      <p className="text-muted-foreground">
        {t('Duration logging now opens directly from the dashboard.')}
      </p>
      <Link
        href={href()}
        className="touch-hitbox self-start text-primary underline underline-offset-4">
        {t('Back to dashboard')}
      </Link>
    </MainWrapper>
  );
}
