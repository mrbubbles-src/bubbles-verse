const formatter = new Intl.DateTimeFormat();

/** Format timestamps of browser-only records after store hydration, in the visitor's time zone. */
export function localRecordDate(timestamp: number) {
  return Number.isFinite(timestamp) && Math.abs(timestamp) <= 8.64e15
    ? formatter.format(timestamp)
    : '—';
}
