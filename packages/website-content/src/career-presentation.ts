import { differenceInMonths, parse } from 'date-fns';

export const careerMarkdownElements = [
  'p',
  'em',
  'strong',
  'ul',
  'ol',
  'li',
  'a',
  'code',
  'br',
];

/** Formats a completed period using the precision supplied by the author. */
export function formatDuration(
  start: string,
  end: string,
  { year, month }: { year: string; month: string },
  countEndMonth: boolean
): string {
  const startHasMonth = start.includes('.');
  const endHasMonth = end.includes('.');

  // Both year-only: granularity is years, no month arithmetic needed.
  if (!startHasMonth && !endHasMonth) {
    const years = parseInt(end, 10) - parseInt(start, 10);
    if (years <= 0) {
      return '';
    }
    return `${years} ${year}`;
  }

  const startDate = parsePeriodDate(start, 'first');
  const endDate = parsePeriodDate(end, 'last');

  // Employment covers both stated calendar months; education uses the elapsed month range.
  const totalMonths =
    differenceInMonths(endDate, startDate) + (countEndMonth ? 1 : 0);
  if (totalMonths <= 0) {
    return '';
  }

  if (totalMonths < 12) {
    return `${totalMonths} ${month}`;
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (months === 0) {
    return `${years} ${year}`;
  }
  return `${years} ${year} ${months} ${month}`;
}

/** Normalizes year-only dates to the relevant first or last month. */
function parsePeriodDate(str: string, fallbackMonth: 'first' | 'last'): Date {
  if (str.includes('.')) {
    return parse(str, 'MM.yyyy', new Date(2000, 0, 1));
  }
  return parse(
    `${fallbackMonth === 'last' ? '12' : '01'}.${str}`,
    'MM.yyyy',
    new Date(2000, 0, 1)
  );
}
