import type {
  MarkdownEditorDraft,
  MarkdownEditorDraftStorage,
} from '@bubbles/markdown-editor';

import {
  peekCreateDraft,
  peekEditDraft,
} from '@bubbles/markdown-editor/drafts';

import type { VaultEntryDraftMode } from './entry-drafts';
import { clearVaultEntryDraft, getVaultEntryDraftScope } from './entry-drafts';

export const LOCAL_DRAFT_EVENT = 'vault-local-drafts-changed';
export const LOCAL_DRAFT_PREFIX = 'vault-local:';
const tokenPattern = /^[a-f0-9]{24}$/;
const entryPattern = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/;

export type LocalDraft = {
  key: string;
  kind: VaultEntryDraftMode;
  href: `/vault/entries/${string}`;
  navigateHref: string;
  title?: string;
  updatedAt?: number;
};

type Stored = { draft: MarkdownEditorDraft; updatedAt: number };
export type StorageProblem = 'unavailable' | 'changed';

export function newDraftToken() {
  // The HTTP development host also supports getRandomValues.
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (n) =>
    n.toString(16).padStart(2, '0')
  ).join('');
}

function ownerPrefix(owner: string) {
  return `${LOCAL_DRAFT_PREFIX}${encodeURIComponent(owner)}:`;
}

export function localDraftKey(
  owner: string,
  mode: VaultEntryDraftMode,
  id: string | null
) {
  if (
    !owner ||
    !id ||
    !(mode === 'create' ? tokenPattern : entryPattern).test(id)
  )
    return null;
  return `${ownerPrefix(owner)}${mode}:${id}`;
}

function parseRecord(raw: string | null): Stored | null {
  if (!raw) return null;
  try {
    const record = JSON.parse(raw);
    const draft = record?.draft;
    if (
      !Number.isSafeInteger(record?.updatedAt) ||
      record.updatedAt < 1 ||
      record.updatedAt > 8640000000000000 ||
      !draft ||
      typeof draft !== 'object' ||
      Array.isArray(draft) ||
      (draft.content !== undefined &&
        (!Array.isArray(draft.content?.blocks) ||
          !draft.content.blocks.every(
            (block: { type?: unknown; data?: unknown }) =>
              typeof block?.type === 'string' &&
              block.data &&
              typeof block.data === 'object'
          ))) ||
      (draft.tags !== undefined &&
        (!Array.isArray(draft.tags) ||
          !draft.tags.every((tag: unknown) => typeof tag === 'string'))) ||
      [draft.title, draft.description, draft.slug].some(
        (value) => value !== undefined && typeof value !== 'string'
      )
    )
      return null;
    return record;
  } catch {
    return null;
  }
}

export function readLocalDraft(key: string) {
  try {
    return parseRecord(window.localStorage.getItem(key))?.draft ?? null;
  } catch {
    return null;
  }
}

function titleOf(draft: MarkdownEditorDraft) {
  const title = draft.title?.trim();
  if (title) return title;
  const text = draft.content?.blocks.find(
    (block) => typeof block.data.text === 'string' && block.data.text.trim()
  )?.data.text;
  return typeof text === 'string'
    ? text
        .replace(/<[^>]*>/g, '')
        .trim()
        .slice(0, 100)
    : undefined;
}

/** A storage key is never used directly as a route or copied into a link. */
export function listLocalDrafts(owner: string): LocalDraft[] {
  if (!owner) return [];
  const drafts: LocalDraft[] = [];
  const prefix = ownerPrefix(owner);
  const local = window.localStorage;
  for (let i = 0; i < local.length; i++) {
    const key = local.key(i);
    if (!key?.startsWith(prefix)) continue;
    const [kind, id] = key.slice(prefix.length).split(':');
    if (
      !id ||
      (kind !== 'create' && kind !== 'edit') ||
      localDraftKey(owner, kind, id) !== key
    )
      continue;
    const stored = parseRecord(local.getItem(key));
    if (!stored) continue;
    const href =
      kind === 'create'
        ? '/vault/entries/new'
        : (`/vault/entries/${id}` as const);
    drafts.push({
      key,
      kind,
      href,
      navigateHref: kind === 'create' ? `${href}?draft=${id}` : href,
      title: titleOf(stored.draft),
      updatedAt: stored.updatedAt,
    });
  }
  drafts.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));

  // Older drafts had no account marker. Offer explicit recovery without revealing their contents.
  const create = peekCreateDraft();
  if (create?.scope === 'vault-entry:create') {
    drafts.push({
      key: create.scope,
      kind: 'create',
      href: '/vault/entries/new',
      navigateHref: '/vault/entries/new?draft=resume',
    });
  }
  const scope = peekEditDraft()?.scope;
  const id =
    scope?.startsWith('vault-entry:') && scope.slice('vault-entry:'.length);
  if (scope && id && id !== 'create' && entryPattern.test(id)) {
    const href = `/vault/entries/${id}` as const;
    drafts.push({
      key: scope,
      kind: 'edit',
      href,
      navigateHref: `${href}?draft=resume`,
    });
  }
  return drafts;
}

export function discardLocalDraft(
  item: Pick<LocalDraft, 'key' | 'href' | 'kind' | 'updatedAt'>
) {
  const mode = item.kind;
  const id =
    mode === 'edit' ? item.href.slice('/vault/entries/'.length) : undefined;
  if (item.key === getVaultEntryDraftScope({ mode, id })) {
    clearVaultEntryDraft({ mode, id });
    return true;
  }
  try {
    if (
      !item.key.startsWith(LOCAL_DRAFT_PREFIX) ||
      !item.updatedAt ||
      parseRecord(window.localStorage.getItem(item.key))?.updatedAt !==
        item.updatedAt
    )
      return false;
    window.localStorage.removeItem(item.key);
    window.dispatchEvent(new Event(LOCAL_DRAFT_EVENT));
    return true;
  } catch {
    return false;
  }
}

// EditorJS refreshes timestamps and block IDs on load. Those changes alone are not edits.
function fingerprint(draft: MarkdownEditorDraft) {
  return JSON.stringify([
    draft.content?.blocks.map(({ type, data, tunes }) => [type, data, tunes]) ??
      [],
    draft.description ?? '',
    draft.tags ?? [],
    draft.status ?? 'unpublished',
    draft.slugManuallyEdited ? draft.slug : null,
    draft.draftMetadata?.primaryCategoryId,
  ]);
}

/** Keep the editor's opening snapshot stable even when the sidebar re-renders. */
export function openDraftStorage(
  key: string,
  baseline: MarkdownEditorDraft,
  report: (problem: StorageProblem) => void
): MarkdownEditorDraftStorage & { unavailable: boolean } {
  let raw: string | null;
  let closed = false;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    raw = null;
    closed = true;
  }
  const stored = parseRecord(raw);
  if (raw !== null && !stored) {
    closed = true;
  }
  let previous = fingerprint(stored?.draft ?? baseline);
  let updatedAt = stored?.updatedAt ?? 0;

  function write(draft?: MarkdownEditorDraft) {
    if (closed) return;
    try {
      if (window.localStorage.getItem(key) !== raw) {
        closed = true;
        report('changed');
        return;
      }
      if (!draft) {
        closed = true;
        if (raw === null) return;
        window.localStorage.removeItem(key);
      } else {
        const first = raw === null;

        updatedAt = Math.max(Date.now(), updatedAt + 1);
        const next = JSON.stringify({ draft, updatedAt });
        window.localStorage.setItem(key, next);
        raw = next;
        window.dispatchEvent(
          first
            ? new Event(LOCAL_DRAFT_EVENT)
            : new CustomEvent(LOCAL_DRAFT_EVENT, {
                detail: { key, title: titleOf(draft), updatedAt },
              })
        );
        return;
      }
      window.dispatchEvent(new Event(LOCAL_DRAFT_EVENT));
    } catch {
      report('unavailable');
    }
  }
  return {
    unavailable: closed,
    load: () => stored?.draft ?? null,
    save(draft) {
      const current = fingerprint(draft);
      if (current === previous) return;
      previous = current;
      write(draft);
    },
    clear: () => write(),
  };
}
