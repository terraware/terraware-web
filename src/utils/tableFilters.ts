import { parseLocalizedNumber } from 'src/utils/useNumberFormatter';

/**
 * Returns a date-range filter function for use with EditableTable columns.
 *
 * MRT passes a wrapped row and Dayjs bounds; V2 passes the original record and string bounds.
 *
 * @param field - Key of the row object whose value holds an ISO date string (YYYY-MM-DD prefix).
 */
const makeDateRangeFilterFn =
  <T extends Record<string, unknown>>(field: keyof T) =>
  (row: T, _columnId: string, filterValue: unknown[]): boolean => {
    const toDayStr = (val: unknown): string | null => {
      if (val === null || val === undefined) {
        return null;
      }
      if (typeof val === 'object') {
        const dayjsLike = val as { format?: (f: string) => string; isValid?: () => boolean };
        if (typeof dayjsLike.format === 'function' && typeof dayjsLike.isValid === 'function') {
          return dayjsLike.isValid() ? dayjsLike.format('YYYY-MM-DD') : null;
        }
      }
      if (typeof val === 'string' && /^\d{4}-\d{2}-\d{2}/.test(val)) {
        return val.substring(0, 10);
      }
      return null;
    };

    const minStr = toDayStr(filterValue[0]);
    const maxStr = toDayStr(filterValue[1]);
    if (!minStr && !maxStr) {
      return true;
    }

    const original = (row as { original?: T }).original ?? row;
    const dateStr = original[field] as string | undefined;
    if (!dateStr) {
      return false;
    }

    const rowDateStr = dateStr.substring(0, 10);
    if (minStr && rowDateStr < minStr) {
      return false;
    }
    if (maxStr && rowDateStr > maxStr) {
      return false;
    }
    return true;
  };

/**
 * Numeric range column filter that leaves out rows with no value.
 *
 * Material React Table's inclusive range filter compares a missing value as an empty string, which
 * sorts below any maximum, so a maximum-only filter keeps every row the column has no number for.
 *
 * The limits are text the user typed, read in the locale the cells are written in so a decimal
 * comma means what it looks like, and the row's value is read with the column's own value function
 * so what is compared is what the cell shows. A limit that is not a number at all matches nothing, rather than
 * quietly dropping the constraint and showing rows that are outside it.
 */
const EMPTY_BOUND = 'empty';
const INVALID_BOUND = 'invalid';

const makeNumberRangeFilterFn =
  <T>(locale: string | undefined, readValue: (row: T) => number | undefined) =>
  (row: T, _columnId: string, filterValue: unknown[]): boolean => {
    const bound = (limit: unknown) => {
      if (limit === null || limit === undefined || (typeof limit === 'string' && limit.trim() === '')) {
        return EMPTY_BOUND;
      }
      return parseLocalizedNumber(limit, locale) ?? INVALID_BOUND;
    };

    const min = bound(filterValue?.[0]);
    const max = bound(filterValue?.[1]);
    if (min === INVALID_BOUND || max === INVALID_BOUND) {
      return false;
    }
    if (min === EMPTY_BOUND && max === EMPTY_BOUND) {
      return true;
    }

    // Both tables read the record itself, so a value the cells round is compared the same way in
    // each of them. MRT wraps the row; V2 passes the record.
    const original = ((row as { original?: T }).original ?? row) as T;
    const value = readValue(original);
    if (typeof value !== 'number' || Number.isNaN(value)) {
      return false;
    }

    return (min === EMPTY_BOUND || value >= min) && (max === EMPTY_BOUND || value <= max);
  };

/**
 * Multi-select column filter that matches the cell value exactly.
 *
 */
const exactMultiSelectFilterFn = <T>(row: T, columnId: string, filterValue: unknown[]): boolean => {
  if (!filterValue || filterValue.length === 0) {
    return true;
  }

  const tableRow = row as unknown as { getValue?: (id: string) => unknown };
  const cellValue = tableRow.getValue ? tableRow.getValue(columnId) : (row as Record<string, unknown>)[columnId];
  const rowValue = cellValue === null || cellValue === undefined ? '' : String(cellValue);

  return filterValue.some((value) => String(value) === rowValue);
};

export { exactMultiSelectFilterFn, makeDateRangeFilterFn, makeNumberRangeFilterFn };
