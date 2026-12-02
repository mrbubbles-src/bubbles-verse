import { afterEach, expect, it, vi } from 'vitest';

import {
  clearCreateDraft,
  CREATE_DRAFT_KEY,
  CREATE_DRAFT_UPDATED_EVENT,
  EDIT_DRAFT_KEY,
  loadCreateDraft,
  saveCreateDraft,
} from '../../src/lib/draft-storage';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

it('preserves active and legacy drafts on a failed overwrite and cleans up on retry', () => {
  const storage = window.localStorage;
  const legacy = 'topic-editor-create-draft';
  saveCreateDraft({ title: 'Last good draft' }, 'first');
  storage.setItem(legacy, '{"title":"Older"}');
  storage.setItem(`${legacy}:first`, '{"title":"Scoped legacy"}');
  storage.setItem(EDIT_DRAFT_KEY, '{"title":"Editing"}');

  const events = vi.spyOn(window, 'dispatchEvent');
  const storageMethods: Storage = Object.hasOwn(storage, 'setItem')
    ? storage
    : Object.getPrototypeOf(storage);
  vi.spyOn(storageMethods, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Storage is full', 'QuotaExceededError');
  });
  saveCreateDraft({ title: 'Replacement' }, 'second');

  expect(loadCreateDraft('first')).toEqual({ title: 'Last good draft' });
  expect(loadCreateDraft('second')).toBeNull();
  expect(storage.getItem(legacy)).toBe('{"title":"Older"}');
  expect(storage.getItem(`${legacy}:first`)).toBe('{"title":"Scoped legacy"}');
  expect(events).not.toHaveBeenCalled();

  saveCreateDraft({ title: 'Replacement' }, 'second');
  expect(loadCreateDraft('second')).toEqual({ title: 'Replacement' });
  expect(loadCreateDraft('first')).toBeNull();
  expect(storage.getItem(legacy)).toBeNull();
  expect(storage.getItem(`${legacy}:first`)).toBeNull();
  expect(events).toHaveBeenLastCalledWith(
    expect.objectContaining({ type: CREATE_DRAFT_UPDATED_EVENT })
  );

  clearCreateDraft();
  expect(storage.getItem(CREATE_DRAFT_KEY)).toBeNull();
  expect(storage.getItem(EDIT_DRAFT_KEY)).toBe('{"title":"Editing"}');
});
