import { type FieldUpdatedActionPayload } from 'src/queries/generated/events';

export const percentFormatter = (locale?: string) =>
  new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });

export const roundEventPercent = (value: string | undefined, locale?: string) => {
  if (!value) {
    return undefined;
  }
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const group = parts.find(({ type }) => type === 'group')?.value ?? ',';
  const decimal = parts.find(({ type }) => type === 'decimal')?.value ?? '.';
  const percent = Number(value.replaceAll(group, '').replace(/[\s%]/g, '').replace(decimal, '.'));
  return Number.isFinite(percent) ? percentFormatter(locale).format(percent / 100) : value;
};

export const formatExpectedPrecision = ({ changedFrom, changedTo }: FieldUpdatedActionPayload, locale?: string) => {
  const from = changedFrom?.[0];
  const to = changedTo?.[0];
  const before = roundEventPercent(from, locale);
  const after = roundEventPercent(to, locale);
  if (from && to && from !== to && before === after) {
    return `±${from} → ±${to}`;
  }
  return `${before ? `±${before}` : '–'} → ${after ? `±${after}` : '–'}`;
};
