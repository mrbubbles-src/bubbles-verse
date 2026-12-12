const common = { timeZone: 'Europe/Berlin' };
const formatters = {
  date: new Intl.DateTimeFormat('de-DE', { ...common, dateStyle: 'medium' }),
  timestamp: new Intl.DateTimeFormat('de-DE', {
    ...common,
    dateStyle: 'medium',
    timeStyle: 'short',
  }),
  table: new Intl.DateTimeFormat('de-DE', {
    ...common,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }),
};

/** Display a stored timestamp in the same editorial time zone on the server and in the browser. */
export function formatDashboardDate(
  iso: string,
  style: keyof typeof formatters = 'timestamp'
) {
  const timestamp = Date.parse(iso);
  return Number.isFinite(timestamp) ? formatters[style].format(timestamp) : '—';
}
