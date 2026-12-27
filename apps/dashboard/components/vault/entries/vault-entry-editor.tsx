'use client';

import type {
  VaultEntryCategoryOption,
  VaultEntryInitialData,
} from '@/lib/vault/entries';
import type { MarkdownEditorSubmitData } from '@bubbles/markdown-editor';

import { vaultEntryPrefix } from '@/lib/vault/entry-path';

import { useContext, useMemo } from 'react';

import {
  createEditorImageUploader,
  MarkdownEditor,
} from '@bubbles/markdown-editor';
import { useHydrated } from '@bubbles/ui/hooks/use-hydrated';

import { useCopy } from '@/i18n/client';
import { DraftOwner } from './draft-context';
import { useVaultEntryDraft } from './use-vault-entry-draft';

import '@bubbles/markdown-editor/styles/editor';
import '@bubbles/markdown-editor/styles/preview';

import { getVaultEntryFeedbackHref } from '@/lib/vault/entry-feedback';
import { mutateVaultEntry } from '@/lib/vault/entry-mutations';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

import { toast } from '@bubbles/ui/lib/sonner';
import { Button } from '@bubbles/ui/shadcn/button';

import { NewPostButton } from './entry-category';

const starterTags = [
  'CSS',
  'Git',
  'HTML',
  'JavaScript',
  'Node.js',
  'React',
  'SQL',
  'TypeScript',
];

type VaultEntryEditorProps = {
  categories: VaultEntryCategoryOption[];
  tagSuggestions?: string[];
  initialData?: VaultEntryInitialData;
  mode?: 'create' | 'edit';
};

export function VaultEntryEditor(props: VaultEntryEditorProps) {
  const owner = useContext(DraftOwner);
  const params = useSearchParams();
  const token = params.get('draft');
  const categoryId = props.mode === 'edit' ? null : params.get('categoryId');
  const hydrated = useHydrated();
  if (!hydrated)
    return (
      <div
        aria-busy="true"
        className="min-h-[60dvh] rounded-xs bg-muted/40 motion-safe:animate-pulse"
      />
    );
  return (
    <EntrySession
      key={`${owner}:${props.initialData?.id ?? 'new'}:${token ?? ''}:${categoryId ?? ''}`}
      {...props}
      owner={owner}
      token={token}
      categoryId={categoryId}
    />
  );
}

function EntrySession({
  owner,
  token,
  categoryId,
  categories,
  tagSuggestions = [],
  initialData,
  mode = 'create',
}: VaultEntryEditorProps & {
  owner: string;
  token: string | null;
  categoryId: string | null;
}) {
  const { t, href, label } = useCopy();

  const router = useRouter();
  const {
    selectedCategoryId,
    selectCategory,
    draftStorageScope,
    draftStorage,
    ready,
    warning,
  } = useVaultEntryDraft(
    owner,
    token,
    categories,
    mode,
    initialData,
    categoryId
  );
  const editorInitialData = useMemo(
    () =>
      initialData && {
        content: initialData.editorContent,
        title: initialData.title,
        slug: initialData.slug,
        description: initialData.description,
        tags: initialData.tags,
        status: initialData.status,
      },
    [initialData]
  );
  const selectedCategory = useMemo(
    () =>
      categories.find((category) => category.id === selectedCategoryId) ?? null,
    [categories, selectedCategoryId]
  );
  const imageUploader = useMemo(
    () =>
      createEditorImageUploader({
        endpoint: '/api/editor-image-upload',
        imageFolder: 'coding-vault/entries',
      }),
    []
  );
  /** Keep the open draft if validation, transport or the server rejects the save. */
  async function handleSuccess(payload: MarkdownEditorSubmitData) {
    if (!selectedCategoryId) {
      toast.error(t('Bitte wähle zuerst eine Vault-Kategorie.'));
      throw new Error('Missing Vault category.');
    }

    const save = { payload, primaryCategoryId: selectedCategoryId };
    const message =
      mode === 'create'
        ? await mutateVaultEntry({ mode: 'create', ...save })
        : initialData
          ? await mutateVaultEntry({
              mode: 'edit',
              id: initialData.id,
              ...save,
            })
          : t('Der zu bearbeitende Eintrag fehlt.');
    if (message) {
      toast.error(label(message));
      throw new Error(message);
    }

    router.push(
      href(getVaultEntryFeedbackHref(mode === 'edit' ? 'updated' : 'created'))
    );
    router.refresh();
  }

  const title =
    mode === 'edit' && initialData ? initialData.title : t('Neuer Eintrag');
  if (!selectedCategory || (mode === 'create' && !selectedCategory.childSlug)) {
    return (
      <section className="grid justify-items-start gap-4">
        <h1 className="sr-only">{title}</h1>
        {categories.some((item) => item.childSlug) ? (
          <NewPostButton
            categories={categories}
            initialCategoryId={selectedCategoryId || categoryId}
            onChoose={selectCategory}
          />
        ) : (
          <>
            <h2 className="text-xl font-semibold">
              {t('Erst eine Unterkategorie anlegen')}
            </h2>
            <Button
              render={<Link href={href('/vault/categories')} />}
              nativeButton={false}>
              {t('Zu den Kategorien')}
            </Button>
          </>
        )}
      </section>
    );
  }
  const slugPrefix = vaultEntryPrefix(selectedCategory);
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <h1 className="sr-only">{title}</h1>
      {warning && (
        <p role="alert" className="text-sm text-destructive">
          {warning === 'changed'
            ? t(
                'Dieser Entwurf wurde in einem anderen Tab geändert oder entfernt. Deine Änderungen hier werden nicht mehr automatisch gespeichert.'
              )
            : t(
                'Dieser Browser konnte den Entwurf nicht sichern. Kopiere deine Änderungen vor dem Verlassen der Seite.'
              )}
        </p>
      )}

      {!ready ? null : (
        <MarkdownEditor
          key={draftStorageScope}
          draftStorage={draftStorage}
          draftStorageScope={draftStorageScope}
          imageUploader={imageUploader}
          draftMetadata={{ primaryCategoryId: selectedCategoryId }}
          initialData={editorInitialData}
          isEditMode={mode === 'edit'}
          onSuccess={handleSuccess}
          slugPrefix={slugPrefix}
          existingSlug={
            initialData?.primaryCategoryId === selectedCategoryId
              ? initialData.slug
              : undefined
          }
          tagSuggestions={[...tagSuggestions, ...starterTags]}
        />
      )}
    </div>
  );
}
