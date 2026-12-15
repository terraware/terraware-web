import { getCutTestViabilityPercent } from './utils';

describe('getCutTestViabilityPercent', () => {
  it('includes both filled and compromised seeds in the percentage', () => {
    expect(getCutTestViabilityPercent({ seedsFilled: 12, seedsCompromised: 3, seedsTested: 20 })).toBe(75);
  });

  it('converts numeric strings before adding the seed counts', () => {
    expect(getCutTestViabilityPercent({ seedsFilled: '12', seedsCompromised: '3', seedsTested: '20' })).toBe(75);
  });

  it('rounds fractional percentages down', () => {
    expect(getCutTestViabilityPercent({ seedsFilled: 2, seedsCompromised: 0, seedsTested: 3 })).toBe(66);
  });

  it('returns NaN for zero seeds tested and zero viable seeds, and Infinity for a positive count', () => {
    expect(getCutTestViabilityPercent({ seedsFilled: 0, seedsCompromised: 0, seedsTested: 0 })).toBeNaN();
    expect(getCutTestViabilityPercent({ seedsFilled: 1, seedsCompromised: 0, seedsTested: 0 })).toBe(Infinity);
  });
});
