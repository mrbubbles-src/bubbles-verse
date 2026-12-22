import type { ReactNode } from 'react';

import { Suspense } from 'react';

import { connection } from 'next/server';

import { applicationStage } from '@bubbles/database-access/environment';
import { Badge } from '@bubbles/ui/shadcn/badge';

import DashboardLoading from '../loading';

/** Keep the boundary below the shared layout during in-app navigation.
 * Each page still authorizes the manager directly before loading its data.
 */
export function VaultSection({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <VaultEnvironment>{children}</VaultEnvironment>
    </Suspense>
  );
}

async function VaultEnvironment({ children }: { children: ReactNode }) {
  await connection();
  const stage = applicationStage(process.env);
  if (!stage) {
    return <p>Für diese Umgebung ist kein Coding Vault freigegeben.</p>;
  }
  const local = stage === 'development';
  return (
    <>
      <p className="mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
        <Badge variant={local ? 'secondary' : 'default'}>
          {local ? 'Entwicklung' : 'Produktion'}
        </Badge>
        <span>
          {local
            ? 'Veröffentlichte Beiträge sind nur im lokalen Coding Vault sichtbar.'
            : 'Veröffentlichte Beiträge sind öffentlich sichtbar.'}
        </span>
      </p>
      {children}
    </>
  );
}
