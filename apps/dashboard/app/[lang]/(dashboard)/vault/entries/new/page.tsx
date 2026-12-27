import { requireDashboardManagerSession } from '@/lib/auth/session';
import { getVaultEntryCreationModel } from '@/lib/vault/entries';

import { VaultEntryEditor } from '@/components/vault/entries/vault-entry-editor';
import { VaultSection } from '../../vault-section';

/**
 * Renders the create-entry workspace for the Coding Vault.
 *
 * The page keeps the dashboard shell minimal and delegates the actual authoring
 * flow to the shared Vault editor wrapper.
 */
export default function NewVaultEntryPage() {
  return (
    <VaultSection>
      <NewVaultEntry />
    </VaultSection>
  );
}

async function NewVaultEntry() {
  await requireDashboardManagerSession();
  const creationModel = await getVaultEntryCreationModel();

  return (
    <VaultEntryEditor
      categories={creationModel.categories}
      tagSuggestions={creationModel.tagSuggestions}
    />
  );
}
