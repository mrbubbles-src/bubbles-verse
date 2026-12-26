import { websiteOrder } from '@/lib/website-order/contract';
import { planOrder } from '@/lib/website-order/store';

import { describe, expect, it, vi } from 'vitest';

vi.mock('@/drizzle/db', () => ({ db: {} }));

const a = { id: 'a', revision: 2 };
const b = { id: 'b', revision: 1 };
const c = { id: 'c', revision: 3 };
const live = [
  { ...a, pin: 1, rank: 5 },
  { ...b, pin: 4, rank: 10 },
  { ...c, pin: null, rank: 1 },
];

describe('published website order', () => {
  it('starts each group at one, closes gaps and leaves untouched records alone', () => {
    expect(
      planOrder({ section: 'projects', pinned: [b, a], entries: [c] }, live)
    ).toEqual([
      { id: 'b', previous: 4, patch: { order: 1, pin: 1 } },
      { id: 'a', previous: 1, patch: { order: 2, pin: 2 } },
    ]);
    expect(planOrder({ section: 'career', entries: [c] }, [live[2]!])).toEqual(
      []
    );
  });
  it('never accepts a partial set, duplicate, group change, draft, or stale revision', () => {
    for (const [pinned, entries] of [
      [[a, b], []],
      [[a, a], [c]],
      [[a, c], [b]],
      [
        [a, b],
        [c, { ...c, id: 'draft' }],
      ],
      [[a, { ...b, revision: 7 }], [c]],
    ] as const) {
      expect(() =>
        planOrder(
          { section: 'projects', pinned: [...pinned], entries: [...entries] },
          live
        )
      ).toThrow(expect.objectContaining({ status: 409 }));
    }
  });
  it('keeps content, environment, numeric positions and individual pins out of the contract', () => {
    for (const body of [
      { section: 'texts', entries: [a] },
      { section: 'mascots', entries: [{ ...a, draft: {} }] },
      { section: 'career', entries: [a], stage: 'production' },
      { section: 'career', entries: [{ ...a, order: 1 }] },
      { section: 'projects', pinned: [{ ...a, pin: 1 }], entries: [] },
      { section: 'projects', pinned: [a, b, c, a, b], entries: [] },
      { section: 'career', entries: [] },
    ])
      expect(websiteOrder.safeParse(body).success).toBe(false);
  });
});
