import { library, vaultMetadata } from '@/lib/social';

import { getPublishedLibrary } from '@/components/layout/vault/published-library';
import VaultIndex from '@/components/layout/vault/vault-index';
import { getCopy } from '@/i18n/server';

export async function generateMetadata() {
  const { language } = await getCopy();
  return vaultMetadata(library, [], language);
}

export default async function VaultPage() {
  return <VaultIndex sections={await getPublishedLibrary()} />;
}
