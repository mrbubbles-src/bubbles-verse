import {
  discardLocalDraft,
  listLocalDrafts,
  localDraftKey,
  newDraftToken,
  openDraftStorage,
} from '@/lib/vault/local-draft-storage';

import { afterEach, describe, expect, it, vi } from 'vitest';

const owner = 'one';
const key = 'vault-local:one:edit:item';
const article = {
  description: 'Saved version',
  content: { blocks: [{ type: 'paragraph', data: { text: 'Hello' } }] },
};

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('Vault local drafts', () => {
  it('keeps new posts, edits and accounts separate and clears only a selected revision', () => {
    const report = vi.fn();
    const first = newDraftToken();
    const second = newDraftToken();
    const ids = [first, second, 'first-post', 'second-post'];
    for (const id of ids) {
      const mode = id.includes('-') ? 'edit' : 'create';
      for (const author of [owner, 'two']) {
        const slot = localDraftKey(author, mode, id)!;
        const storage = openDraftStorage(slot, {}, report);
        expect(storage.load()).toBeNull();
        storage.save({
          description: id,
          title: author + id,
          draftMetadata: { primaryCategoryId: 'cat' },
        });
        expect(openDraftStorage(slot, {}, report).load()).toMatchObject({
          description: id,
          draftMetadata: { primaryCategoryId: 'cat' },
        });
      }
    }
    const items = listLocalDrafts(owner);
    expect(items).toHaveLength(4);
    expect(items.map((i) => i.navigateHref)).toEqual(
      expect.arrayContaining([
        `/vault/entries/new?draft=${first}`,
        `/vault/entries/new?draft=${second}`,
        '/vault/entries/first-post',
        '/vault/entries/second-post',
      ])
    );
    expect(items.every((i) => i.title?.startsWith(owner))).toBe(true);
    const target = items.find((i) => i.title === owner + first)!;
    expect(discardLocalDraft(target)).toBe(true);
    expect(listLocalDrafts(owner)).toEqual(items.filter((i) => i !== target));
    expect(listLocalDrafts('two')).toHaveLength(4);
    expect(report).not.toHaveBeenCalled();
  });

  it('does not save visits, timestamps, regenerated block ids or unrelated rerenders', () => {
    const report = vi.fn();
    const empty = openDraftStorage(
      localDraftKey(owner, 'create', newDraftToken())!,
      {},
      report
    );
    empty.save({
      description: '',
      tags: [],
      status: 'unpublished',
      content: { blocks: [] },
    });
    const editor = openDraftStorage(key, article, report);
    editor.save({
      ...article,
      content: {
        time: 1,
        blocks: [{ id: 'new', type: 'paragraph', data: { text: 'Hello' } }],
      },
    });
    expect(listLocalDrafts(owner)).toEqual([]);
    const save = vi.spyOn(Storage.prototype, 'setItem');
    const changed = {
      ...article,
      draftMetadata: { primaryCategoryId: 'other' },
    };
    editor.save(changed);
    editor.save(changed);
    expect(save).toHaveBeenCalledTimes(1);
    expect(openDraftStorage(key, article, report).load()).toEqual(changed);
  });

  it('keeps a newer tab intact after late autosave, submit or stale confirmation', () => {
    const report = vi.fn();
    const a = openDraftStorage(key, article, report);
    a.save({ description: 'first' });
    const item = listLocalDrafts(owner)[0]!;
    const b = openDraftStorage(key, article, report);
    b.save({ description: 'second' });
    a.save({ description: 'stale' });
    a.clear();
    expect(report).toHaveBeenCalledWith('changed');
    expect(discardLocalDraft(item)).toBe(false);
    expect(openDraftStorage(key, article, report).load()?.description).toBe(
      'second'
    );
    b.clear();
    b.save({ description: 'too late' });
    expect(localStorage.getItem(key)).toBeNull();
  });

  it('rejects unsafe ids and damaged records without overwriting them', () => {
    expect(localDraftKey(owner, 'create', 'resume')).toBeNull();
    expect(localDraftKey(owner, 'edit', 'a/b#bad')).toBeNull();
    localStorage.setItem(key, 'broken');
    localStorage.setItem(
      'editor-edit-draft',
      JSON.stringify({ scope: 'vault-entry:../../bad' })
    );
    localStorage.setItem(
      'editor-create-draft',
      JSON.stringify({ scope: 'another-app' })
    );
    const editor = openDraftStorage(key, article, vi.fn());
    expect(editor.unavailable).toBe(true);
    editor.save({ description: 'replacement' });
    editor.clear();
    expect(listLocalDrafts(owner)).toEqual([]);
    expect(localStorage.getItem(key)).toBe('broken');
  });

  it('reports storage failure and retains the previous recoverable copy', () => {
    const report = vi.fn();
    const editor = openDraftStorage(key, article, report);
    editor.save({ description: 'first' });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    editor.save({ description: 'last' });
    expect(report).toHaveBeenCalledWith('unavailable');
    expect(openDraftStorage(key, article, report).load()?.description).toBe(
      'first'
    );
  });
});
