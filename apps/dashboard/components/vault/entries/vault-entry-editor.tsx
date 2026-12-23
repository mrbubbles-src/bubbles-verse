'use client';

import type {
  VaultEntryCategoryOption,
  VaultEntryInitialData,
} from '@/lib/vault/entries';
import type {
  MarkdownEditorStatus,
  MarkdownEditorSubmitData,
} from '@bubbles/markdown-editor';

import { useMemo } from 'react';

import {
  createEditorImageUploader,
  MarkdownEditor,
} from '@bubbles/markdown-editor';

import { useCopy } from '@/i18n/client';
import { useVaultEntryDraft } from './use-vault-entry-draft';

import '@bubbles/markdown-editor/styles/editor';
import '@bubbles/markdown-editor/styles/preview';

import { getVaultEntryPreviewHref } from '@/lib/vault/entry-drafts';
import { getVaultEntryFeedbackHref } from '@/lib/vault/entry-feedback';
import { mutateVaultEntry } from '@/lib/vault/entry-mutations';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { toast } from '@bubbles/ui/lib/sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@bubbles/ui/shadcn/alert-dialog';
import { Badge } from '@bubbles/ui/shadcn/badge';
import { Button } from '@bubbles/ui/shadcn/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@bubbles/ui/shadcn/select';

type VaultEntryEditorProps = {
  categories: VaultEntryCategoryOption[];
  initialData?: VaultEntryInitialData;
  mode?: 'create' | 'edit';
};

/**
 * Renders the first real Vault entry authoring flow.
 *
 * The shared markdown editor still owns metadata, preview, imports, and image
 * uploads. The dashboard adds only the Vault-specific category selection and
 * persistence handoff to the local API route.
 */
export function VaultEntryEditor({
  categories,
  initialData,
  mode = 'create',
}: VaultEntryEditorProps) {
  const { t, href, label } = useCopy();

  const router = useRouter();
  const {
    selectedCategoryId,
    selectCategory,
    draftStorageScope,
    draftConflict,
    showConflict,
    ready,
    handleReplaceDraft,
    handleKeepExistingDraft,
  } = useVaultEntryDraft(categories, mode, initialData);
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
  const previewHref = getVaultEntryPreviewHref({
    id: initialData?.id,
    mode,
  });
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

  if (categories.length === 0) {
    return (
      <section className="flex flex-col gap-4 rounded-[2rem] border border-dashed border-border/60 bg-background/70 px-5 py-8 shadow-sm shadow-black/5 sm:px-6">
        <h2 className="text-2xl font-semibold tracking-tight text-balance">
          {t('Erst eine Kategorie anlegen')}
        </h2>
        <p className="max-w-2xl text-sm text-pretty text-muted-foreground sm:text-base">
          {t(
            'Für neue Vault-Einträge brauchen wir zuerst mindestens eine Oberkategorie oder Unterkategorie. Danach kann der Editor den Slug direkt aus dem Kategorienpfad ableiten.'
          )}
        </p>
        <div>
          <Button
            render={<Link href={href('/vault/categories')} />}
            nativeButton={false}
            className="rounded-full px-5">
            {t('Zu den Kategorien')}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <AlertDialog open={showConflict}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('Aktuellen Entwurf ersetzen?')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('Du hast gerade noch einen lokalen Entwurf für')}{' '}
              <strong>{draftConflict && label(draftConflict.label)}</strong>{' '}
              {t(
                'offen. Wenn du hier weitermachst, wird dieser Entwurf verworfen und durch die neue Bearbeitung ersetzt.'
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={handleKeepExistingDraft}>
              {mode === 'create' ? t('Weiter bearbeiten') : t('Zum Entwurf')}
            </AlertDialogCancel>
            <AlertDialogAction
              type="button"
              variant="destructive"
              onClick={handleReplaceDraft}>
              {mode === 'create' ? t('Neu beginnen') : t('Ersetzen')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <VaultEntryHeader
        categories={categories}
        initialData={initialData}
        mode={mode}
        previewHref={previewHref}
        selectedCategory={selectedCategory}
        onSelect={selectCategory}
      />

      {!ready ? null : (
        <MarkdownEditor
          key={mode === 'edit' && initialData ? initialData.id : 'create'}
          draftStorageScope={draftStorageScope}
          imageUploader={imageUploader}
          draftMetadata={{ primaryCategoryId: selectedCategoryId }}
          initialData={editorInitialData}
          isEditMode={mode === 'edit'}
          onSuccess={handleSuccess}
          slugStrategy={({ title }) => [
            selectedCategory?.topLevelSlug ?? '',
            selectedCategory?.childSlug ?? '',
            title,
          ]}
        />
      )}
    </div>
  );
}

/** Keep editable category metadata and preview navigation independent of local drafts. */
function VaultEntryHeader({
  categories,
  initialData,
  mode,
  previewHref,
  selectedCategory,
  onSelect,
}: VaultEntryEditorProps & {
  previewHref: string;
  selectedCategory: VaultEntryCategoryOption | null;
  onSelect: (categoryId: string) => void;
}) {
  const { t, href, label } = useCopy();

  const statusLabel = getVaultEntryStatusLabel(
    mode === 'edit' ? initialData?.status : 'unpublished'
  );

  return (
    <header className="flex flex-col gap-5 pb-6 lg:flex-row lg:items-start lg:justify-between">
      <div className="min-w-0 space-y-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-[0.24em] text-muted-foreground uppercase">
            {mode === 'edit' ? t('Eintrag bearbeiten') : t('Eintrag')}
          </p>
          {mode === 'edit' && initialData ? (
            <div className="space-y-1">
              <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                {initialData.title}
              </h1>
            </div>
          ) : (
            <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
              {t('Neuer Eintrag')}
            </h1>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Badge
            variant={statusLabel === 'Veröffentlicht' ? 'published' : 'draft'}>
            {label(statusLabel)}
          </Badge>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">
              {t('Kategorie')}
            </span>
            <Select
              value={selectedCategory?.id ?? ''}
              onValueChange={(value) => onSelect(value ?? '')}>
              <SelectTrigger
                id="vault-entry-category"
                aria-label={t('Kategorie')}
                className="h-9 w-auto min-w-56 rounded-full bg-transparent px-3 text-sm shadow-none">
                <SelectValue placeholder={t('Kategorie wählen')}>
                  {selectedCategory?.label ?? t('Kategorie wählen')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent align="start">
                <SelectGroup>
                  {categories.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          render={
            <Link href={href(previewHref)} target="_blank" rel="noreferrer" />
          }
          nativeButton={false}
          type="button"
          variant="outline">
          {t('Vorschau')}
        </Button>
      </div>
    </header>
  );
}

/**
 * Maps package-level publish state to the compact editorial label.
 *
 * @param status Current markdown-editor status value.
 * @returns Human-readable status label for the page header.
 */
function getVaultEntryStatusLabel(
  status?: MarkdownEditorStatus
): 'Entwurf' | 'Veröffentlicht' {
  return status === 'published' ? 'Veröffentlicht' : 'Entwurf';
}
