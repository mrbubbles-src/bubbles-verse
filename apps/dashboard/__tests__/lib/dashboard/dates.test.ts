import { formatDashboardDate } from '@/lib/dashboard/dates';

import { describe, expect, it } from 'vitest';

describe('editorial dates', () => {
  it('uses the Berlin day even across a UTC day boundary', () => {
    expect(formatDashboardDate('2026-06-02T22:15:00Z', 'date')).toBe(
      '03.06.2026'
    );
    expect(formatDashboardDate('2026-06-02T22:15:00Z')).toContain('00:15');
    expect(formatDashboardDate('2026-12-02T22:15:00Z', 'table')).toContain(
      '23:15'
    );
  });
  it('keeps the table readable for an invalid timestamp', () => {
    expect(formatDashboardDate('invalid')).toBe('—');
  });
});
