import { requireDashboardManagerSession } from '@/lib/auth/session';
import { getVaultEntryPreviewData } from '@/lib/vault/entries';
import { getVaultEntryDraftScope } from '@/lib/vault/entry-drafts';

import { notFound } from 'next/navigation';

import { VaultEntryPreview } from '@/components/vault/entries/vault-entry-preview';
import { VaultSection } from '../../vault-section';

type EditVaultEntryPreviewPageProps = {
  params: Promise<{
    id: string;
  }>;
};

/**
 * Renders the standalone fullscreen preview for one existing Vault entry.
 *
 * The route stays independent from `/vault/entries/[id]` so editors can open a
 * second tab without the sidebar treating preview work like another edit item.
 *
 * @param props Dynamic route params with the content item identifier.
 * @returns Standalone preview page for the current Vault entry.
 */
export default function EditVaultEntryPreviewPage(
  props: EditVaultEntryPreviewPageProps
) {
  return (
    <VaultSection>
      <EditVaultEntryPreview {...props} />
    </VaultSection>
  );
}

async function EditVaultEntryPreview({
  params,
}: EditVaultEntryPreviewPageProps) {
  await requireDashboardManagerSession();
  const { id } = await params;
  const previewData = await getVaultEntryPreviewData(id);

  if (!previewData) {
    notFound();
  }

  return (
    <VaultEntryPreview
      draftScope={getVaultEntryDraftScope({
        id,
        mode: 'edit',
      })}
      fallbackDescription={previewData.description}
      fallbackSerializedContent={previewData.serializedContent}
      fallbackSlug={previewData.slug}
      fallbackTitle={previewData.title}
      mode="edit"
    />
  );
}
