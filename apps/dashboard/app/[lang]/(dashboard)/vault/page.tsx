import { requireDashboardManagerSession } from '@/lib/auth/session';
import { getVaultOverviewModel } from '@/lib/vault/overview';

import { VaultOverview } from '@/components/vault/vault-overview';
import { VaultSection } from './vault-section';

export default function VaultPage() {
  return (
    <VaultSection>
      {async (notice) => {
        await requireDashboardManagerSession();
        return (
          <VaultOverview
            notice={notice}
            model={await getVaultOverviewModel()}
          />
        );
      }}
    </VaultSection>
  );
}
