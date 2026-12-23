import type { Language } from '@bubbles/ui/lib/languages';

const common = { timeZone: 'Europe/Berlin' };

function makeFormats(locale: string) {
  return {
    date: new Intl.DateTimeFormat(locale, { ...common, dateStyle: 'medium' }),
    timestamp: new Intl.DateTimeFormat(locale, {
      ...common,
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
    table: new Intl.DateTimeFormat(locale, {
      ...common,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  };
}
const formats = { de: makeFormats('de-DE'), en: makeFormats('en-GB') };

/** Display a stored timestamp in the same editorial time zone on the server and in the browser. */
export function formatDashboardDate(
  iso: string,
  style: keyof typeof formats.de = 'timestamp',
  language: Language = 'de'
) {
  const timestamp = Date.parse(iso);
  return Number.isFinite(timestamp)
    ? formats[language][style].format(timestamp)
    : '—';
}
