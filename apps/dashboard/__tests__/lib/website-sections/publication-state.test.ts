import {
  confirmedCommand,
  publicationState,
} from '@/lib/website-sections/publication-state';

import { expect, it } from 'vitest';

const record = { id: 'copy', revision: 3, publishedRevision: null };
const saved = {
  record,
  validated: { title: 'Title' },
  home: false,
  busy: false,
  changed: false,
  pending: false,
};

it('distinguishes defaults, new drafts, local changes and saved revisions', () => {
  const empty = { ...saved, record: undefined };
  expect(publicationState(empty).status).toBe('Neuer Entwurf');
  expect(publicationState({ ...empty, home: true }).status).toContain(
    'Standardtexte'
  );
  expect(publicationState({ ...empty, changed: true }).save).toEqual({
    action: 'create',
    draft: saved.validated,
  });
  expect(publicationState({ ...saved, changed: true })).toMatchObject({
    status: 'Ungespeicherte Änderungen',
    save: { action: 'save', revision: 3 },
  });
  expect(publicationState(saved)).toMatchObject({
    status: 'Entwurf gespeichert',
    publish: { action: 'publish', revision: 3 },
  });
});

it.each([
  { busy: true },
  { changed: true },
  { validated: undefined },
  { issue: 'invalid' },
  { record: undefined },
])('prevents publication for %o', (change) => {
  expect(publicationState({ ...saved, ...change }).publish).toBeUndefined();
});

it('withdraws a live revision, permits its replacement and rejects stale consent', () => {
  const live = publicationState({
    ...saved,
    record: { ...record, publishedRevision: 3 },
    pending: true,
  });
  expect(live.status).toBe('Veröffentlicht');
  expect(live.publish).toBeUndefined();
  expect(live.refresh).toEqual({ action: 'refresh' });
  const newer = publicationState({
    ...saved,
    record: { ...record, revision: 4, publishedRevision: 3 },
  });
  expect(newer.status).toContain('bisherige Fassung');
  expect(newer.publish?.revision).toBe(4);
  expect(confirmedCommand(newer, live.withdraw!)).toBeUndefined();
  expect(
    confirmedCommand(newer, publicationState(saved).publish!)
  ).toBeUndefined();
  expect(confirmedCommand(newer, newer.publish!)).toEqual({
    action: 'publish',
    id: 'copy',
    revision: 4,
  });
});
