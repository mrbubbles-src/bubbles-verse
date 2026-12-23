'use client';

import type {
  VaultEntryCategoryOption,
  VaultEntryInitialData,
} from '@/lib/vault/entries';
import type { MarkdownEditorStoredDraft } from '@bubbles/markdown-editor';

import { getVaultEntryDraftScope } from '@/lib/vault/entry-drafts';

import { useEffect, useReducer } from 'react';

import { useRouter, useSearchParams } from 'next/navigation';

import {
  clearCreateDraft,
  clearEditDraft,
  loadCreateDraft,
  loadEditDraft,
  peekCreateDraft,
  peekEditDraft,
} from '@bubbles/markdown-editor';

import { useCopy } from '@/i18n/client';

type VaultEntryDraftConflict = {
  href: '/vault/entries/new' | `/vault/entries/${string}`;
  label: 'Neuer Eintrag' | 'Eintrag bearbeiten';
};

type VaultEntryDraftConflictState = {
  checkedHref: string | null;
  selectedCategoryId: string;
  conflict: VaultEntryDraftConflict | null;
  resolvedHref: string | null;
};

type VaultEntryDraftConflictAction =
  | { type: 'selectCategory'; categoryId: string }
  | {
      type: 'sync';
      categoryId: string;
      currentHref: string;
      conflict: VaultEntryDraftConflict | null;
    }
  | {
      type: 'resolve';
      categoryId?: string;
      currentHref: string;
    };

/**
 * Tracks whether the current route may mount the editor or still needs a
 * draft-replacement decision from the author.
 *
 * @param state Current draft-guard state for the active route.
 * @param action Sync or resolve action for the current href.
 * @returns Updated draft-guard state.
 */
function reduceVaultEntryDraftConflict(
  state: VaultEntryDraftConflictState,
  action: VaultEntryDraftConflictAction
): VaultEntryDraftConflictState {
  if (action.type === 'selectCategory') {
    return { ...state, selectedCategoryId: action.categoryId };
  }

  if (action.type === 'resolve') {
    return {
      ...state,
      selectedCategoryId: action.categoryId ?? state.selectedCategoryId,
      conflict: null,
      resolvedHref: action.currentHref,
    };
  }

  return {
    checkedHref: action.currentHref,
    selectedCategoryId: action.categoryId,
    conflict: action.conflict,
    resolvedHref: action.conflict === null ? action.currentHref : null,
  };
}

/**
 * Resolves one dashboard route href from a stored Vault draft record.
 *
 * @param draft Stored draft record from the markdown-editor package.
 * @param mode Draft mode that owns the slot.
 * @returns Matching dashboard route or `null` when the draft is unrelated.
 */
function getVaultEntryDraftConflict(
  draft: MarkdownEditorStoredDraft | null,
  mode: 'create' | 'edit'
): VaultEntryDraftConflict | null {
  if (!draft?.scope?.startsWith('vault-entry:')) {
    return null;
  }

  if (mode === 'create') {
    return draft.scope === 'vault-entry:create'
      ? {
          href: '/vault/entries/new',
          label: 'Neuer Eintrag',
        }
      : null;
  }

  const entryId = draft.scope.slice('vault-entry:'.length);

  if (!entryId || entryId === 'create') {
    return null;
  }

  return {
    href: `/vault/entries/${entryId}`,
    label: 'Eintrag bearbeiten',
  };
}

/** Check the scoped local draft before mounting the editor or allowing a replacement. */
export function useVaultEntryDraft(
  categories: VaultEntryCategoryOption[],
  mode: 'create' | 'edit',
  initialData?: VaultEntryInitialData
) {
  const { href } = useCopy();

  const router = useRouter();
  const searchParams = useSearchParams();
  const defaultCategoryId =
    categories.find(
      (category) => category.id === initialData?.primaryCategoryId
    )?.id ??
    categories[0]?.id ??
    '';

  const [draftConflictState, dispatchDraftConflict] = useReducer(
    reduceVaultEntryDraftConflict,
    {
      checkedHref: null,
      selectedCategoryId: defaultCategoryId,
      conflict: null,
      resolvedHref: null,
    }
  );
  const draftStorageScope = getVaultEntryDraftScope({
    id: initialData?.id,
    mode,
  });
  const currentDraftHref =
    mode === 'edit' && initialData
      ? (`/vault/entries/${initialData.id}` as const)
      : '/vault/entries/new';
  const { selectedCategoryId } = draftConflictState;

  const draftConflict = draftConflictState.conflict;
  const shouldResumeCurrentCreateDraft =
    mode === 'create' && searchParams.get('draft') === 'resume';

  useEffect(() => {
    const nextDraftConflict =
      mode === 'create'
        ? getVaultEntryDraftConflict(peekCreateDraft(), 'create')
        : getVaultEntryDraftConflict(peekEditDraft(), 'edit');

    const currentDraft =
      mode === 'edit'
        ? loadEditDraft(draftStorageScope)
        : loadCreateDraft(draftStorageScope);
    const draftCategoryId = currentDraft?.draftMetadata?.primaryCategoryId;
    dispatchDraftConflict({
      type: 'sync',
      categoryId:
        categories.find((category) => category.id === draftCategoryId)?.id ??
        defaultCategoryId,
      currentHref: currentDraftHref,
      conflict: shouldResumeCurrentCreateDraft
        ? null
        : nextDraftConflict &&
            (mode === 'create' || nextDraftConflict.href !== currentDraftHref)
          ? nextDraftConflict
          : null,
    });
  }, [
    categories,
    currentDraftHref,
    defaultCategoryId,
    draftStorageScope,
    mode,
    shouldResumeCurrentCreateDraft,
  ]);

  /**
   * Clears stale draft slots from another authoring route before continuing.
   *
   * @returns Nothing. The current route keeps rendering after cleanup.
   */
  function handleReplaceDraft() {
    if (mode === 'create') {
      clearCreateDraft();
    } else {
      clearEditDraft();
    }

    dispatchDraftConflict({
      type: 'resolve',
      categoryId: defaultCategoryId,
      currentHref: currentDraftHref,
    });
  }

  /**
   * Returns to the already-open authoring route instead of replacing it.
   *
   * @returns Nothing. Navigation stays inside the current dashboard shell.
   */
  function handleKeepExistingDraft() {
    if (!draftConflict || draftConflict.href === currentDraftHref) {
      dispatchDraftConflict({ type: 'resolve', currentHref: currentDraftHref });
      return;
    }
    router.push(href(draftConflict.href));
  }

  const checked = draftConflictState.checkedHref === currentDraftHref;
  const showConflict =
    checked &&
    draftConflict !== null &&
    draftConflictState.resolvedHref !== currentDraftHref;
  return {
    selectedCategoryId,
    selectCategory: (categoryId: string) =>
      dispatchDraftConflict({ type: 'selectCategory', categoryId }),
    draftStorageScope,
    draftConflict,
    showConflict,
    ready: checked && !showConflict,
    handleReplaceDraft,
    handleKeepExistingDraft,
  };
}
