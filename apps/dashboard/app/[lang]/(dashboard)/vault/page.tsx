import { requireDashboardManagerSession } from '@/lib/auth/session';
import { getVaultOverviewModel } from '@/lib/vault/overview';

import { VaultOverview } from '@/components/vault/vault-overview';
import { VaultSection } from './vault-section';

/**
 * Renders the first real Vault landing page for owners and editors.
 *
 * The overview prioritizes quick authoring routes, compact editorial metrics,
 * and recent activity instead of sending people straight into a dense list.
 */
export default function VaultPage() {
  return (
    <VaultSection>
      <VaultOverviewContent />
    </VaultSection>
  );
}

async function VaultOverviewContent() {
  await requireDashboardManagerSession();
  const model = await getVaultOverviewModel();

  return <VaultOverview model={model} />;
}
