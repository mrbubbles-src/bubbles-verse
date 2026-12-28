'use client';

import type { MarkdownEditorDraft } from '@bubbles/markdown-editor';

import { localDraftKey, readLocalDraft } from '@/lib/vault/local-draft-storage';

import { useContext, useEffect, useState } from 'react';

import { useSearchParams } from 'next/navigation';

import {
  CREATE_DRAFT_KEY,
  EDIT_DRAFT_KEY,
  loadCreateDraft,
  loadEditDraft,
  serializeToMdx,
} from '@bubbles/markdown-editor';
import { MdxRenderer } from '@bubbles/markdown-renderer/preview';
import { appOrigin } from '@bubbles/ui/lib/app-origins';
import { Badge } from '@bubbles/ui/shadcn/badge';

import { useCopy } from '@/i18n/client';
import { DraftOwner } from './draft-context';

type VaultEntryPreviewProps = {
  draftScope: string;
  fallbackDescription?: string;
  fallbackSerializedContent?: string;
  fallbackTitle?: string;
  fallbackSlug?: string;
  mode: 'create' | 'edit';
};

/** Match the public app switcher unless a paired Vault is explicitly configured. */
function vaultOrigin() {
  const configured =
    process.env.NEXT_PUBLIC_CODING_VAULT_APP_URL?.trim() ||
    process.env.NEXT_PUBLIC_VAULT_APP_URL?.trim();
  if (configured) {
    const url = URL.parse(configured);
    return url &&
      ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.origin
      : null;
  }
  return appOrigin('the-coding-vault');
}

/** Match the public reader for saved URLs, including articles predating categories. */
function articlePreviewPath(slug: unknown, savedSlug?: string) {
  if (typeof slug !== 'string' || slug.length > 240) return;
  const segments = slug.split('/');
  if (segments.some((part) => !part || part === '.' || part === '..')) return;
  if (slug !== savedSlug) {
    if (segments.length < 2 || segments.length > 3) return;
    if (!segments.every((part) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(part)))
      return;
  }
  return '/vault/' + segments.map(encodeURIComponent).join('/');
}

/**
 * Renders the standalone fullscreen preview for Vault drafts and entries.
 *
 * The page prefers the current local draft so editors can inspect unsaved work
 * in a separate tab, but falls back to the persisted content when no browser
 * draft exists yet.
 *
 * @param props Preview mode, draft scope, and optional persisted fallback.
 * @returns Full-page markdown preview that mirrors the current draft state.
 */
export function VaultEntryPreview({
  draftScope,
  fallbackDescription,
  fallbackSerializedContent,
  fallbackTitle,
  fallbackSlug,
  mode,
}: VaultEntryPreviewProps) {
  const { t, href } = useCopy();

  const [draft, setDraft] = useState<MarkdownEditorDraft | null>(null);
  const owner = useContext(DraftOwner);
  const token = useSearchParams().get('draft');
  const legacy = token === 'resume';
  const storageKey = legacy
    ? mode === 'edit'
      ? EDIT_DRAFT_KEY
      : CREATE_DRAFT_KEY
    : localDraftKey(
        owner,
        mode,
        mode === 'edit' ? draftScope.slice('vault-entry:'.length) : token
      );

  useEffect(() => {
    const loadDraft = () => {
      setDraft(
        !storageKey
          ? null
          : !legacy
            ? readLocalDraft(storageKey)
            : mode === 'edit'
              ? loadEditDraft(draftScope)
              : loadCreateDraft(draftScope)
      );
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key && event.key !== storageKey) {
        return;
      }

      loadDraft();
    };

    loadDraft();
    window.addEventListener('storage', handleStorage);

    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [draftScope, mode, storageKey, legacy]);

  const serializedContent = draft?.content
    ? serializeToMdx(draft.content)
    : (fallbackSerializedContent?.trim() ?? '');
  const title =
    draft?.title?.trim() || fallbackTitle?.trim() || t('Neuer Eintrag');
  const description = draft?.description?.trim() || fallbackDescription?.trim();
  const path = articlePreviewPath(draft?.slug ?? fallbackSlug, fallbackSlug);
  const hasContent = serializedContent.length > 0;

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-screen-2xl flex-col gap-10 px-5 py-7 sm:px-7 sm:py-9 lg:px-10">
      <header className="flex flex-col gap-5 border-b border-border/50 pb-7">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="outline">{t('Vorschau')}</Badge>
          <Badge variant="secondary">
            {mode === 'edit' ? t('Bearbeiten') : t('Neuer Eintrag')}
          </Badge>
        </div>
        <div className="space-y-3">
          <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            {title}
          </h1>
          {description ? (
            <p className="max-w-4xl text-base leading-7 text-pretty text-muted-foreground sm:text-lg">
              {description}
            </p>
          ) : null}
        </div>
      </header>

      {hasContent ? (
        <section className="min-h-[50dvh]">
          <MdxRenderer
            content={serializedContent}
            articlePreview={{ origin: vaultOrigin(), path: path && href(path) }}
          />
        </section>
      ) : (
        <section className="flex min-h-[40dvh] items-center justify-center rounded-3xl border border-dashed border-border/60 px-8 py-12 text-center">
          <div className="max-w-lg space-y-3">
            <h2 className="text-2xl font-semibold tracking-tight">
              {t('Noch nichts zum Anzeigen')}
            </h2>
            <p className="text-base leading-7 text-muted-foreground">
              {t(
                'Sobald du etwas schreibst, siehst du hier deinen Entwurf als ganze Seite.'
              )}
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
