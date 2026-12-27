'use client';

import type { LocalDraft } from '@/lib/vault/local-draft-storage';

import {
  listLocalDrafts,
  LOCAL_DRAFT_EVENT,
  LOCAL_DRAFT_PREFIX,
} from '@/lib/vault/local-draft-storage';

import { createContext, useContext, useEffect, useState } from 'react';

export const DraftOwner = createContext('');

export function useLocalDrafts(enabled = true) {
  const owner = useContext(DraftOwner);
  const [snapshot, setSnapshot] = useState<{
    owner: string;
    items: LocalDraft[];
    unavailable: boolean;
  } | null>(null);
  useEffect(() => {
    if (!enabled || !owner) return;
    function refresh() {
      try {
        setSnapshot({
          owner,
          items: listLocalDrafts(owner),
          unavailable: false,
        });
      } catch {
        setSnapshot({ owner, items: [], unavailable: true });
      }
    }
    function onSave(event: Event) {
      // Only a new or removed item requires a storage scan. Typing updates one summary.
      const summary = event instanceof CustomEvent ? event.detail : null;
      if (!summary) return refresh();
      setSnapshot((previous) => {
        const item = previous?.items.find((entry) => entry.key === summary.key);
        if (!item || !previous) return previous;
        return {
          ...previous,
          items: [
            { ...item, title: summary.title, updatedAt: summary.updatedAt },
            ...previous.items.filter((entry) => entry !== item),
          ],
        };
      });
    }
    function onStorage({ key }: StorageEvent) {
      if (
        !key ||
        key.startsWith(LOCAL_DRAFT_PREFIX) ||
        key.includes('editor-create-draft') ||
        key.includes('editor-edit-draft')
      )
        refresh();
    }
    refresh();
    window.addEventListener(LOCAL_DRAFT_EVENT, onSave);
    window.addEventListener('create-draft-updated', refresh);
    window.addEventListener('edit-draft-updated', refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LOCAL_DRAFT_EVENT, onSave);
      window.removeEventListener('create-draft-updated', refresh);
      window.removeEventListener('edit-draft-updated', refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [enabled, owner]);
  return enabled && snapshot?.owner === owner ? snapshot : null;
}
