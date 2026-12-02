import defaultStrings from 'src/strings';
import { setTestLocale } from 'src/test-utils/setupStrings';
import { SeedWithdrawalPurpose } from 'src/types/Accession';
import { SeedWithdrawalPurposes, seedWithdrawalPurposeLabel, withdrawalPurposes } from 'src/utils/withdrawalPurposes';

const otherWithName = (name: string): string =>
  defaultStrings.formatString(defaultStrings.OTHER_COLON_X, name) as string;

describe('seedWithdrawalPurposeLabel', () => {
  it('labels the built-in purposes', () => {
    expect(seedWithdrawalPurposeLabel('Nursery', defaultStrings)).toBe(defaultStrings.NURSERY);
    expect(seedWithdrawalPurposeLabel('Out-planting', defaultStrings)).toBe(defaultStrings.PLANTING);
    expect(seedWithdrawalPurposeLabel('Viability Testing', defaultStrings)).toBe(defaultStrings.VIABILITY_TESTING);
    expect(seedWithdrawalPurposeLabel('Other', defaultStrings)).toBe(defaultStrings.OTHER);
  });

  it('names an Other withdrawal that has a custom purpose', () => {
    const label = seedWithdrawalPurposeLabel('Other', defaultStrings, 'Sale');

    expect(label).toBe(otherWithName('Sale'));
    expect(label).toContain('Sale');
    expect(label).not.toBe(defaultStrings.OTHER);
  });

  it('keeps the name as the user typed it', () => {
    expect(seedWithdrawalPurposeLabel('Other', defaultStrings, 'Donación de Árboles')).toBe(
      otherWithName('Donación de Árboles')
    );
  });

  it('reads as plain Other when no custom purpose was given', () => {
    expect(seedWithdrawalPurposeLabel('Other', defaultStrings, undefined)).toBe(defaultStrings.OTHER);
    expect(seedWithdrawalPurposeLabel('Other', defaultStrings, '')).toBe(defaultStrings.OTHER);
  });

  // Withdrawals made before purposes existed have none, and the page reads them as Other.
  it('reads a withdrawal with no purpose as Other', () => {
    expect(seedWithdrawalPurposeLabel(undefined, defaultStrings)).toBe(defaultStrings.OTHER);
    expect(seedWithdrawalPurposeLabel(undefined, defaultStrings, 'Sale')).toBe(otherWithName('Sale'));
  });

  // A name only ever belongs to an Other withdrawal; a stray one must not change a built-in label.
  it('ignores a custom purpose on a built-in purpose', () => {
    expect(seedWithdrawalPurposeLabel('Nursery', defaultStrings, 'Sale')).toBe(defaultStrings.NURSERY);
    expect(seedWithdrawalPurposeLabel('Out-planting', defaultStrings, 'Sale')).toBe(defaultStrings.PLANTING);
    expect(seedWithdrawalPurposeLabel('Viability Testing', defaultStrings, 'Sale')).toBe(
      defaultStrings.VIABILITY_TESTING
    );
  });

  it('labels every purpose the type allows', () => {
    SeedWithdrawalPurposes.forEach((purpose) => {
      expect(seedWithdrawalPurposeLabel(purpose, defaultStrings)).toBeTruthy();
    });
  });

  // The name is the user's own text and is not translated; everything around it is.
  it('takes both the label and the template from the active locale', () => {
    setTestLocale('es');

    expect(seedWithdrawalPurposeLabel('Nursery', defaultStrings)).toBe(defaultStrings.NURSERY);
    expect(seedWithdrawalPurposeLabel('Other', defaultStrings, 'Sale')).toBe(
      defaultStrings.formatString(defaultStrings.OTHER_COLON_X, 'Sale')
    );
    expect(seedWithdrawalPurposeLabel('Other', defaultStrings, 'Sale')).toContain('Sale');
  });
});

describe('withdrawalPurposes', () => {
  it('offers every purpose the type allows, labelled the same way the tables label it', () => {
    const options = withdrawalPurposes(defaultStrings);

    expect(options.map(({ value }) => value)).toEqual(SeedWithdrawalPurposes);
    options.forEach(({ label, value }) => {
      expect(label).toBe(seedWithdrawalPurposeLabel(value as SeedWithdrawalPurpose, defaultStrings));
    });
  });
});
