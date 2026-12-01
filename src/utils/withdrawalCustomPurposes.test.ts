import { WithdrawalCustomPurposePayload } from 'src/queries/generated/withdrawalCustomPurposes';
import strings from 'src/strings';
import { SeedWithdrawalPurpose } from 'src/types/Accession';
import {
  customPurposeFilterValue,
  customPurposeIdFromFilterValue,
  findCustomPurposeByName,
  normalizeCustomPurposeName,
  resolveBuiltInPurpose,
} from 'src/utils/withdrawalCustomPurposes';
import { SeedWithdrawalPurposes } from 'src/utils/withdrawalPurposes';

const customPurpose = (id: number, name: string, isArchived = false): WithdrawalCustomPurposePayload => ({
  id,
  isArchived,
  name,
});

describe('normalizeCustomPurposeName', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeCustomPurposeName('  Sale  ')).toBe('sale');
  });

  it('lowercases the name', () => {
    expect(normalizeCustomPurposeName('SALE')).toBe('sale');
  });

  it('strips accents', () => {
    expect(normalizeCustomPurposeName('Sále')).toBe('sale');
  });

  it('normalizes case, accent and whitespace variants of the same name identically', () => {
    const normalized = ['Sale', ' sale ', 'Sále', '\tSÁLE\n'].map(normalizeCustomPurposeName);
    expect(new Set(normalized)).toEqual(new Set(['sale']));
  });

  it('keeps inner whitespace and punctuation', () => {
    expect(normalizeCustomPurposeName('  Donación de Árboles  ')).toBe('donacion de arboles');
  });

  it('returns an empty string for a name that is only whitespace', () => {
    expect(normalizeCustomPurposeName('   ')).toBe('');
    expect(normalizeCustomPurposeName('')).toBe('');
  });
});

describe('findCustomPurposeByName', () => {
  const sale = customPurpose(1, 'Sale');
  const donation = customPurpose(2, 'Donación');
  const archivedResearch = customPurpose(3, 'Research', true);
  const customPurposes = [sale, donation, archivedResearch];

  it('matches an exact name', () => {
    expect(findCustomPurposeByName(customPurposes, 'Sale')).toBe(sale);
  });

  it('matches regardless of case', () => {
    expect(findCustomPurposeByName(customPurposes, 'sALE')).toBe(sale);
  });

  it('matches regardless of surrounding whitespace', () => {
    expect(findCustomPurposeByName(customPurposes, '  Sale  ')).toBe(sale);
  });

  it('matches regardless of accents', () => {
    expect(findCustomPurposeByName(customPurposes, 'Sále')).toBe(sale);
    expect(findCustomPurposeByName(customPurposes, 'donacion')).toBe(donation);
  });

  it('matches a saved name that has accents when searching without them', () => {
    expect(findCustomPurposeByName([donation], ' DONACION ')).toBe(donation);
  });

  it('includes archived purposes', () => {
    expect(findCustomPurposeByName(customPurposes, ' research ')).toBe(archivedResearch);
  });

  it('returns undefined for a name that does not match', () => {
    expect(findCustomPurposeByName(customPurposes, 'Giveaway')).toBeUndefined();
  });

  it('does not match on a partial name', () => {
    expect(findCustomPurposeByName(customPurposes, 'Sal')).toBeUndefined();
    expect(findCustomPurposeByName(customPurposes, 'Sales')).toBeUndefined();
  });

  it('returns undefined for an empty or whitespace-only name', () => {
    expect(findCustomPurposeByName(customPurposes, '')).toBeUndefined();
    expect(findCustomPurposeByName(customPurposes, '   ')).toBeUndefined();
  });

  it('returns undefined when a purpose has a blank name and the searched name is empty', () => {
    expect(findCustomPurposeByName([customPurpose(4, '  ')], '  ')).toBeUndefined();
  });

  it('returns undefined when the list is empty', () => {
    expect(findCustomPurposeByName([], 'Sale')).toBeUndefined();
  });

  it('returns the first match when several purposes normalize the same', () => {
    const duplicate = customPurpose(5, ' sale ');
    expect(findCustomPurposeByName([sale, duplicate], 'SALE')).toBe(sale);
  });
});

describe('customPurposeFilterValue', () => {
  it('round-trips the ID it was built from', () => {
    expect(customPurposeIdFromFilterValue(customPurposeFilterValue(12))).toBe(12);
  });

  // The filter's values share one list with the built-in purposes, so a custom purpose must not
  // collide with a purpose the server understands.
  it('cannot be mistaken for a built-in purpose', () => {
    SeedWithdrawalPurposes.forEach((purpose) => {
      expect(customPurposeFilterValue(3)).not.toBe(purpose);
    });
  });

  it('gives different purposes different values', () => {
    expect(customPurposeFilterValue(3)).not.toBe(customPurposeFilterValue(30));
  });
});

describe('customPurposeIdFromFilterValue', () => {
  it('reads the ID out of a custom purpose value', () => {
    expect(customPurposeIdFromFilterValue('customPurpose:7')).toBe(7);
  });

  it('returns undefined for a built-in purpose', () => {
    SeedWithdrawalPurposes.forEach((purpose) => {
      expect(customPurposeIdFromFilterValue(purpose)).toBeUndefined();
    });
  });

  // A saved filter from an older version of the page holds a label, not a value.
  it('returns undefined for a purpose label', () => {
    expect(customPurposeIdFromFilterValue(strings.OTHER)).toBeUndefined();
    expect(customPurposeIdFromFilterValue(strings.PLANTING)).toBeUndefined();
  });

  it('returns undefined for a bare number', () => {
    expect(customPurposeIdFromFilterValue('7')).toBeUndefined();
  });

  // These values come back from browser storage, where they may be stale or hand-edited, and are
  // looked up against the organization's purposes: anything but a plain id is not one.
  it('returns undefined for a malformed ID', () => {
    expect(customPurposeIdFromFilterValue('customPurpose:seven')).toBeUndefined();
    expect(customPurposeIdFromFilterValue('customPurpose:7a')).toBeUndefined();
    expect(customPurposeIdFromFilterValue('customPurpose:')).toBeUndefined();
    expect(customPurposeIdFromFilterValue('customPurpose:  ')).toBeUndefined();
    expect(customPurposeIdFromFilterValue('customPurpose: 7 ')).toBeUndefined();
    expect(customPurposeIdFromFilterValue('customPurpose:1e3')).toBeUndefined();
    expect(customPurposeIdFromFilterValue('customPurpose:0x10')).toBeUndefined();
    expect(customPurposeIdFromFilterValue('customPurpose:-3')).toBeUndefined();
  });

  it('returns undefined when the prefix is not at the start', () => {
    expect(customPurposeIdFromFilterValue('purpose customPurpose:7')).toBeUndefined();
  });

  it('returns undefined for an empty value', () => {
    expect(customPurposeIdFromFilterValue('')).toBeUndefined();
  });
});

describe('resolveBuiltInPurpose', () => {
  // How the seed withdrawals and nursery withdrawals tables call it: the values the server takes,
  // plus the labels an older version of the page persisted.
  const labelToValue: Record<string, SeedWithdrawalPurpose> = {
    [strings.NURSERY]: 'Nursery',
    [strings.PLANTING]: 'Out-planting',
    [strings.VIABILITY_TESTING]: 'Viability Testing',
    [strings.OTHER]: 'Other',
  };
  const resolve = (filterValue: string) => resolveBuiltInPurpose(filterValue, SeedWithdrawalPurposes, labelToValue);

  it('keeps a value the server already understands', () => {
    SeedWithdrawalPurposes.forEach((purpose) => {
      expect(resolve(purpose)).toBe(purpose);
    });
  });

  it('maps a label persisted by an older version of the page back to its value', () => {
    expect(resolve(strings.PLANTING)).toBe('Out-planting');
    expect(resolve(strings.NURSERY)).toBe('Nursery');
    expect(resolve(strings.OTHER)).toBe('Other');
  });

  it('returns undefined for a custom purpose, which is not a built-in purpose', () => {
    expect(resolve(customPurposeFilterValue(7))).toBeUndefined();
  });

  // A label saved in a locale that is no longer active is dropped rather than sent to the server.
  it('returns undefined for an unrecognized value', () => {
    expect(resolve('Plantación')).toBeUndefined();
    expect(resolve('out-planting')).toBeUndefined();
    expect(resolve('')).toBeUndefined();
  });

  it('returns undefined when no labels are known', () => {
    expect(resolveBuiltInPurpose(strings.PLANTING, SeedWithdrawalPurposes, {})).toBeUndefined();
    expect(resolveBuiltInPurpose('Out-planting', SeedWithdrawalPurposes, {})).toBe('Out-planting');
  });
});
