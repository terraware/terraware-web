import { WithdrawalCustomPurposePayload } from 'src/queries/generated/withdrawalCustomPurposes';

/** The longest name the server accepts, measured after trimming. */
export const CUSTOM_PURPOSE_MAX_LENGTH = 50;

/**
 * Mirrors how the server matches custom purpose names: trimmed, case-insensitive and
 * accent-insensitive, so "Sale", " sale " and "Sále" all resolve to the same saved purpose.
 */
export const normalizeCustomPurposeName = (name: string): string =>
  name
    .trim()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export const findCustomPurposeByName = (
  customPurposes: WithdrawalCustomPurposePayload[],
  name: string
): WithdrawalCustomPurposePayload | undefined => {
  const normalized = normalizeCustomPurposeName(name);
  return normalized === ''
    ? undefined
    : customPurposes.find((customPurpose) => normalizeCustomPurposeName(customPurpose.name) === normalized);
};

export const isCustomPurposeTooLong = (name: string): boolean => name.trim().length > CUSTOM_PURPOSE_MAX_LENGTH;

const CUSTOM_PURPOSE_FILTER_PREFIX = 'customPurpose:';

/**
 * A purpose filter's selection outlives the locale and the organization it was made in, so the
 * options it offers carry these values rather than their labels.
 */
export const customPurposeFilterValue = (customPurposeId: number): string =>
  `${CUSTOM_PURPOSE_FILTER_PREFIX}${customPurposeId}`;

export const customPurposeIdFromFilterValue = (filterValue: string): number | undefined => {
  if (!filterValue.startsWith(CUSTOM_PURPOSE_FILTER_PREFIX)) {
    return undefined;
  }
  // These values come back from browser storage, so anything that isn't plainly an id is refused
  // rather than coerced: Number() would read '', '1e3' and ' 7 ' as numbers.
  const customPurposeId = filterValue.slice(CUSTOM_PURPOSE_FILTER_PREFIX.length);
  return /^\d+$/.test(customPurposeId) ? Number(customPurposeId) : undefined;
};

/**
 * The purpose a selected filter stands for, or undefined if it isn't one: a custom purpose, or a
 * label persisted by an older version of the page in a locale that is no longer active. Anything
 * unrecognized is left out of the search rather than sent as a purpose the server would reject.
 */
export const resolveBuiltInPurpose = <T extends string>(
  filterValue: string,
  knownPurposes: readonly T[],
  labelToValue: Record<string, T>
): T | undefined => {
  if (knownPurposes.includes(filterValue as T)) {
    return filterValue as T;
  }
  return labelToValue[filterValue];
};
