'use client';

import type {
  VaultEntryCategoryOption,
  VaultEntryInitialData,
} from '@/lib/vault/entries';
import type { VaultEntryDraftMode } from '@/lib/vault/entry-drafts';
import type { StorageProblem } from '@/lib/vault/local-draft-storage';

import { getVaultEntryDraftScope } from '@/lib/vault/entry-drafts';
import {
  localDraftKey,
  newDraftToken,
  openDraftStorage,
} from '@/lib/vault/local-draft-storage';

import { useEffect, useState } from 'react';

import { loadCreateDraft, loadEditDraft } from '@bubbles/markdown-editor';

// During hydration the parent's navigation listener is mounted after its children.
function replaceDraftToken(token: string | null, categoryId?: string) {
  let cancelled = false;
  queueMicrotask(() => {
    if (cancelled) return;
    const url = new URL(window.location.href);
    if (categoryId) url.searchParams.set('categoryId', categoryId);
    if (token) url.searchParams.set('draft', token);
    else url.searchParams.delete('draft');
    window.history.replaceState(null, '', url);
  });
  return () => {
    cancelled = true;
  };
}

export function useVaultEntryDraft(
  owner: string,
  token: string | null,
  categories: VaultEntryCategoryOption[],
  mode: VaultEntryDraftMode,
  initialData?: VaultEntryInitialData,
  requestedCategory?: string | null
) {
  const scope = getVaultEntryDraftScope({ mode, id: initialData?.id });
  const legacy = token === 'resume';
  const key = localDraftKey(
    owner,
    mode,
    mode === 'edit' ? (initialData?.id ?? null) : token
  );
  const defaultCategory =
    categories.find((item) =>
      mode === 'edit'
        ? item.id === initialData?.primaryCategoryId
        : item.id === requestedCategory && item.childSlug
    )?.id ?? '';
  const [warning, setWarning] = useState<StorageProblem | null>(null);
  const [draftStorage] = useState(() =>
    !legacy && key
      ? openDraftStorage(
          key,
          {
            content: initialData?.editorContent,
            description: initialData?.description,
            slug: initialData?.slug,
            slugManuallyEdited: Boolean(initialData?.slug),
            status: initialData?.status,
            tags: initialData?.tags,
            draftMetadata: { primaryCategoryId: defaultCategory },
          },
          setWarning
        )
      : undefined
  );
  const [draft] = useState(() =>
    legacy
      ? mode === 'edit'
        ? loadEditDraft(scope)
        : loadCreateDraft(scope)
      : draftStorage?.load()
  );
  const savedCategory = categories.find(
    (item) =>
      item.id === draft?.draftMetadata?.primaryCategoryId &&
      (item.childSlug || (mode === 'edit' && item.id === defaultCategory))
  );
  const selectedCategoryId = savedCategory?.id ?? defaultCategory;
  const ready = legacy ? Boolean(draft) : Boolean(draftStorage);

  useEffect(() => {
    if (ready || !owner || !selectedCategoryId) return;
    if (legacy || mode === 'create')
      return replaceDraftToken(mode === 'create' ? newDraftToken() : null);
  }, [selectedCategoryId, legacy, mode, owner, ready]);

  function selectCategory(id: string) {
    replaceDraftToken(ready ? token : newDraftToken(), id);
  }

  return {
    ready,
    warning: draftStorage?.unavailable ? 'unavailable' : warning,
    selectedCategoryId,
    selectCategory,
    draftStorageScope: legacy ? scope : (key ?? scope),
    draftStorage,
  };
}
