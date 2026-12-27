import { requireDashboardManagerSession } from '@/lib/auth/session';
import { listVaultEntryCategoryOptions } from '@/lib/vault/entries';

import { LocalDrafts } from '@/components/vault/entries/local-drafts';
import { VaultSection } from '../vault-section';

export default function VaultDraftsPage() {
  return (
    <VaultSection>
      {async (notice) => {
        await requireDashboardManagerSession();
        return (
          <LocalDrafts
            notice={notice}
            categories={await listVaultEntryCategoryOptions()}
          />
        );
      }}
    </VaultSection>
  );
}
