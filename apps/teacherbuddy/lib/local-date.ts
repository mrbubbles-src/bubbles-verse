const formats = {
  device: new Intl.DateTimeFormat(),
  de: new Intl.DateTimeFormat('de-DE'),
  en: new Intl.DateTimeFormat('en-GB'),
};

/** Format timestamps of browser-only records after store hydration, in the visitor's time zone. */
export function localRecordDate(
  timestamp: number,
  language: keyof typeof formats = 'device'
) {
  return Number.isFinite(timestamp) && Math.abs(timestamp) <= 8.64e15
    ? formats[language].format(timestamp)
    : '—';
}
