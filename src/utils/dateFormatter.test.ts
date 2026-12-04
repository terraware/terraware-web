import { getDateTimeDisplayValue, getMediumDateRange } from './dateFormatter';

const timestamp = Date.parse('2026-11-13T00:30:00Z');

it.each([
  ['en', 'America/Los_Angeles', '2026-11-12 4:30 PM'],
  ['es', 'America/Los_Angeles', '2026-11-12 16:30'],
  ['fr', 'America/Los_Angeles', '2026-11-12 16:30'],
  ['en', 'UTC', '2026-11-13 12:30 AM'],
  ['es', 'UTC', '2026-11-13 0:30'],
  ['fr', 'UTC', '2026-11-13 00:30'],
  ['gx', 'UTC', '2026-11-13 00:30'],
  [null, 'UTC', '2026-11-13 12:30 AM'],
])('formats time using %s and preserves the %s date', (locale, zone, expected) => {
  expect(getDateTimeDisplayValue(timestamp, zone ?? undefined, locale).replace(/\s+/g, ' ')).toBe(expected);
});

describe('getMediumDateRange', () => {
  it.each([
    ['shows the year once for a same-year range by default', '2026-06-03', '2026-06-15', null, 'Jun 3 – 15, 2026'],
    ['shows both years across New Year', '2026-12-29', '2027-01-05', 'en-US', 'Dec 29, 2026 – Jan 5, 2027'],
    ['uses the requested French locale', '2026-06-03', '2026-06-15', 'fr', '3–15 juin 2026'],
  ])('%s', (_description, start, end, locale, expected) => {
    expect(getMediumDateRange(start, end, locale).replace(/\s+/g, ' ')).toBe(expected);
  });
});
