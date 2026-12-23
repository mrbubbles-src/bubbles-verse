import { expect, it } from 'vitest';

import { localRecordDate } from '../local-date';

it('keeps the local calendar day for browser records and tolerates invalid dates', () => {
  const date = new Date(2026, 0, 1, 0, 1);
  expect(localRecordDate(date.getTime())).toBe(date.toLocaleDateString());
  expect(localRecordDate(Number.NaN)).toBe('—');
  expect(localRecordDate(Number.MAX_VALUE)).toBe('—');
});
