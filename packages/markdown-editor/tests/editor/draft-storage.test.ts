import { afterEach, expect, it, vi } from 'vitest';

import {
  clearCreateDraft,
  clearEditDraft,
  CREATE_DRAFT_KEY,
  CREATE_DRAFT_UPDATED_EVENT,
  EDIT_DRAFT_KEY,
  loadCreateDraft,
  loadEditDraft,
  saveCreateDraft,
  saveEditDraft,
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

it.each([
  {
    mode: 'edit',
    save: saveEditDraft,
    load: loadEditDraft,
    clear: clearEditDraft,
  },
  {
    mode: 'create',
    save: saveCreateDraft,
    load: loadCreateDraft,
    clear: clearCreateDraft,
  },
])(
  'does not erase a later $mode draft when a different entry finishes saving',
  ({ save, load, clear }) => {
    save({ title: 'Entry A' }, 'a');
    save({ title: 'Entry B' }, 'b');
    const dispatch = vi.spyOn(window, 'dispatchEvent');
    clear('a');
    expect(load('b')).toEqual({ title: 'Entry B' });
    expect(dispatch).not.toHaveBeenCalled();
    clear('b');
    expect(load('b')).toBeNull();
    expect(dispatch).toHaveBeenCalledTimes(1);
  }
);

it('limits scoped clears to the matching legacy draft', () => {
  const key = 'topic-editor-edit-draft:';
  window.localStorage.setItem(key + 'a', '{"title":"First"}');
  window.localStorage.setItem(key + 'b', '{"title":"Second"}');
  clearEditDraft('a');
  expect(loadEditDraft('a')).toBeNull();
  expect(loadEditDraft('b')).toEqual({ title: 'Second' });
});
