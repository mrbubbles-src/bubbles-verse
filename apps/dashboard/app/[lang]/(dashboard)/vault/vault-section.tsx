import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { connection } from 'next/server';

import { applicationStage } from '@bubbles/database-access/environment';

import { getCopy } from '@/i18n/server';
import DashboardLoading from '../loading';

type VaultSectionProps = {
  /** List pages place the environment next to their primary actions. */
  children: ReactNode | ((notice: string) => ReactNode);
};

/** Keep the boundary below the shared layout during in-app navigation.
 * Each page still authorizes the manager directly before loading its data.
 */
export function VaultSection({ children }: VaultSectionProps) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <VaultEnvironment>{children}</VaultEnvironment>
    </Suspense>
  );
}

async function VaultEnvironment({ children }: VaultSectionProps) {
  const { t } = await getCopy();

  await connection();
  const stage = applicationStage(process.env);
  if (!stage) {
    return <p>{t('Für diese Umgebung ist kein Coding Vault freigegeben.')}</p>;
  }
  const notice =
    stage === 'development'
      ? t('Entwicklung · Nur im lokalen Vault')
      : t('Produktion · Veröffentlichte Beiträge sind öffentlich');
  if (typeof children === 'function') return children(notice);
  return (
    <>
      <p className="mb-3 text-sm text-muted-foreground">{notice}</p>
      {children}
    </>
  );
}
