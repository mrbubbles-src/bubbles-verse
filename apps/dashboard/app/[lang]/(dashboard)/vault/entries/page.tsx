import { requireDashboardManagerSession } from '@/lib/auth/session';
import {
  getVaultEntryListPageModel,
  parseVaultEntryListFilters,
} from '@/lib/vault/entries';

import { VaultEntryWorkspace } from '@/components/vault/entries/vault-entry-workspace';
import { VaultSection } from '../vault-section';

type VaultEntriesPageProps = {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined;
  }>;
};

export default function VaultEntriesPage(props: VaultEntriesPageProps) {
  return (
    <VaultSection>
      {(notice) => <VaultEntries {...props} notice={notice} />}
    </VaultSection>
  );
}

async function VaultEntries({
  searchParams,
  notice,
}: VaultEntriesPageProps & { notice: string }) {
  await requireDashboardManagerSession();
  const filters = parseVaultEntryListFilters(await searchParams);
  const pageModel = await getVaultEntryListPageModel(filters);
  return <VaultEntryWorkspace notice={notice} {...pageModel} />;
}
