import { useCallback, useMemo } from 'react';

import { findLocaleDetails, supportedLocales } from 'src/strings/locales';
import { NumberFormatter } from 'src/types/Number';

import { useLocalization } from '../providers';

const getLocaleToUse = (locale?: string) => (locale === 'gx' ? 'fr' : locale || 'en');

/** The locale numbers are formatted in, which is not always the one the rest of the app is in. */
export const useNumberLocale = (): string => {
  const { activeLocale } = useLocalization();

  return useMemo(() => {
    let locale = getLocaleToUse(activeLocale ?? undefined);
    if (activeLocale && supportedLocales) {
      const localeDetails = findLocaleDetails(supportedLocales, activeLocale);
      locale = localeDetails.id;
    }
    return locale;
  }, [activeLocale]);
};

/**
 * Reads a number the way the given locale writes one, so text a user typed into a filter is read
 * the same way the cell beside it was written. Returns undefined for anything that is not a number.
 */
export const parseLocalizedNumber = (value: unknown, locale?: string): number | undefined => {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }

  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const group = parts.find(({ type }) => type === 'group')?.value ?? ',';
  const decimal = parts.find(({ type }) => type === 'decimal')?.value ?? '.';
  const parsed = Number(value.replaceAll(group, '').replace(/\s/g, '').replace(decimal, '.'));

  return Number.isFinite(parsed) ? parsed : undefined;
};

/**
 * formatter
 */
export const useNumberFormatter = (): NumberFormatter => {
  const localeToUse = useNumberLocale();

  const intlFormat = useMemo(() => new Intl.NumberFormat(localeToUse), [localeToUse]);

  const format = useCallback(
    (num?: number, options?: { decimals?: number }) => {
      if (typeof num === 'undefined') {
        return '';
      }
      if (options?.decimals !== undefined) {
        return new Intl.NumberFormat(localeToUse, {
          minimumFractionDigits: 0,
          maximumFractionDigits: options.decimals,
        }).format(num);
      }
      return intlFormat.format(num);
    },
    [intlFormat, localeToUse]
  );

  return useMemo(() => {
    return {
      format,
    };
  }, [format]);
};
