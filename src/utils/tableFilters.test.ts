import { exactMultiSelectFilterFn, makeDateRangeFilterFn, makeNumberRangeFilterFn } from './tableFilters';

type TestRow = { date?: string; other?: string };

// At runtime MRT wraps the row; simulate that here.
const makeRow = (original: TestRow): TestRow => ({ original }) as unknown as TestRow;

const filterFn = makeDateRangeFilterFn<TestRow>('date');

const dayjsLike = (dateStr: string | null) => ({
  format: (f: string) => (f === 'YYYY-MM-DD' && dateStr ? dateStr : ''),
  isValid: () => dateStr !== null,
});

describe('makeDateRangeFilterFn', () => {
  test('returns true when both filter bounds are empty', () => {
    expect(filterFn(makeRow({ date: '2024-03-01' }), 'date', [null, null])).toBe(true);
    expect(filterFn(makeRow({ date: '2024-03-01' }), 'date', [undefined, undefined])).toBe(true);
    expect(filterFn(makeRow({}), 'date', [null, null])).toBe(true);
  });

  test('returns false when row has no date and a bound is set', () => {
    expect(filterFn(makeRow({}), 'date', [dayjsLike('2024-01-01'), null])).toBe(false);
    expect(filterFn(makeRow({ date: undefined }), 'date', [null, dayjsLike('2024-12-31')])).toBe(false);
  });

  test('filters by min date (dayjs objects)', () => {
    expect(filterFn(makeRow({ date: '2024-03-01' }), 'date', [dayjsLike('2024-03-01'), null])).toBe(true);
    expect(filterFn(makeRow({ date: '2024-03-01' }), 'date', [dayjsLike('2024-03-02'), null])).toBe(false);
    expect(filterFn(makeRow({ date: '2024-03-01' }), 'date', [dayjsLike('2024-02-28'), null])).toBe(true);
  });

  test('filters by max date (dayjs objects)', () => {
    expect(filterFn(makeRow({ date: '2024-03-01' }), 'date', [null, dayjsLike('2024-03-01')])).toBe(true);
    expect(filterFn(makeRow({ date: '2024-03-01' }), 'date', [null, dayjsLike('2024-02-28')])).toBe(false);
    expect(filterFn(makeRow({ date: '2024-03-01' }), 'date', [null, dayjsLike('2024-03-02')])).toBe(true);
  });

  test('filters by both bounds (dayjs objects)', () => {
    expect(filterFn(makeRow({ date: '2024-06-15' }), 'date', [dayjsLike('2024-06-01'), dayjsLike('2024-06-30')])).toBe(
      true
    );
    expect(filterFn(makeRow({ date: '2024-05-31' }), 'date', [dayjsLike('2024-06-01'), dayjsLike('2024-06-30')])).toBe(
      false
    );
    expect(filterFn(makeRow({ date: '2024-07-01' }), 'date', [dayjsLike('2024-06-01'), dayjsLike('2024-06-30')])).toBe(
      false
    );
  });

  test('accepts ISO timestamp strings — only the date part is compared', () => {
    expect(
      filterFn(makeRow({ date: '2024-03-15T10:30:00Z' }), 'date', [dayjsLike('2024-03-01'), dayjsLike('2024-03-31')])
    ).toBe(true);
    expect(
      filterFn(makeRow({ date: '2024-04-01T00:00:00Z' }), 'date', [dayjsLike('2024-03-01'), dayjsLike('2024-03-31')])
    ).toBe(false);
  });

  test('accepts plain YYYY-MM-DD strings as filter bounds', () => {
    expect(filterFn(makeRow({ date: '2024-03-15' }), 'date', ['2024-03-01', '2024-03-31'])).toBe(true);
    expect(filterFn(makeRow({ date: '2024-04-01' }), 'date', ['2024-03-01', '2024-03-31'])).toBe(false);
    expect(filterFn({ date: '2024-03-15' }, 'date', ['2024-03-01', '2024-03-31'])).toBe(true);
    expect(filterFn({ date: '2024-04-01' }, 'date', [null, '2024-03-31'])).toBe(false);
  });

  test('invalid dayjs object is treated as no bound', () => {
    const invalidDayjs = { format: () => '', isValid: () => false };
    expect(filterFn(makeRow({ date: '2024-03-15' }), 'date', [invalidDayjs, null])).toBe(true);
    expect(filterFn(makeRow({ date: '2024-03-15' }), 'date', [null, invalidDayjs])).toBe(true);
  });
});

describe('exactMultiSelectFilterFn', () => {
  // At runtime MRT calls the filter with a Row wrapper that exposes getValue.
  const makeSpeciesRow = (speciesName: unknown) =>
    ({ getValue: () => speciesName }) as unknown as { speciesName: unknown };

  test('returns true when no options are selected', () => {
    expect(exactMultiSelectFilterFn(makeSpeciesRow('Acacia'), 'speciesName', [])).toBe(true);
    expect(exactMultiSelectFilterFn(makeSpeciesRow('Acacia'), 'speciesName', undefined as unknown as unknown[])).toBe(
      true
    );
  });

  test('keeps only rows whose value is one of the selected options', () => {
    expect(exactMultiSelectFilterFn(makeSpeciesRow('Acacia koa'), 'speciesName', ['Acacia koa', 'Banana'])).toBe(true);
    expect(exactMultiSelectFilterFn(makeSpeciesRow('Metrosideros'), 'speciesName', ['Acacia koa', 'Banana'])).toBe(
      false
    );
  });

  test('does not match on substrings', () => {
    expect(exactMultiSelectFilterFn(makeSpeciesRow('Acacia koa'), 'speciesName', ['Acacia'])).toBe(false);
    expect(exactMultiSelectFilterFn(makeSpeciesRow('Acacia'), 'speciesName', ['Acacia koa'])).toBe(false);
  });

  test('treats missing values as empty', () => {
    expect(exactMultiSelectFilterFn(makeSpeciesRow(undefined), 'speciesName', ['Acacia'])).toBe(false);
    expect(exactMultiSelectFilterFn(makeSpeciesRow(null), 'speciesName', ['Acacia'])).toBe(false);
  });
});

describe('makeNumberRangeFilterFn', () => {
  const numberRangeFilterFn = makeNumberRangeFilterFn('en');
  const rangeRow = (value: unknown) => ({ getValue: (_id: string) => value });

  test('keeps every row when neither bound is set', () => {
    expect(numberRangeFilterFn(rangeRow(undefined), 'numTrees', ['', ''])).toBe(true);
    expect(numberRangeFilterFn(rangeRow(5), 'numTrees', [null, undefined])).toBe(true);
  });

  test('leaves out a row with no measurement once a bound is set', () => {
    expect(numberRangeFilterFn(rangeRow(undefined), 'numTrees', ['', '70'])).toBe(false);
    expect(numberRangeFilterFn(rangeRow(undefined), 'numTrees', ['10', ''])).toBe(false);
    expect(numberRangeFilterFn(rangeRow(null), 'numTrees', ['', '70'])).toBe(false);
  });

  test('compares numerically against each bound it was given', () => {
    expect(numberRangeFilterFn(rangeRow(70), 'numTrees', ['', '70'])).toBe(true);
    expect(numberRangeFilterFn(rangeRow(71), 'numTrees', ['', '70'])).toBe(false);
    expect(numberRangeFilterFn(rangeRow(9), 'numTrees', ['10', ''])).toBe(false);
    expect(numberRangeFilterFn(rangeRow(9), 'numTrees', ['1', '10'])).toBe(true);
  });

  // 9 sorts above 10 as text, which is how the default range filter compares values.
  test('does not compare as text', () => {
    expect(numberRangeFilterFn(rangeRow(9), 'numTrees', ['', '10'])).toBe(true);
  });

  test('reads a limit the way the locale writes one', () => {
    const french = makeNumberRangeFilterFn('fr');
    expect(french(rangeRow(1.2), 'maxTreeHeightM', ['', '1,5'])).toBe(true);
    expect(french(rangeRow(9), 'maxTreeHeightM', ['', '1,5'])).toBe(false);
    expect(numberRangeFilterFn(rangeRow(1.2), 'maxTreeHeightM', ['', '1.5'])).toBe(true);
  });

  test('reads a limit written with a group separator', () => {
    expect(numberRangeFilterFn(rangeRow(900), 'treesPerHectare', ['', '1,200'])).toBe(true);
    expect(numberRangeFilterFn(rangeRow(1300), 'treesPerHectare', ['', '1,200'])).toBe(false);
  });

  // A limit that cannot be read is still a limit: dropping it would show rows outside it.
  test('shows nothing for a limit it cannot read', () => {
    expect(numberRangeFilterFn(rangeRow(9), 'numTrees', ['', 'tall'])).toBe(false);
    expect(numberRangeFilterFn(rangeRow(9), 'numTrees', ['tall', ''])).toBe(false);
  });

  test('reads the record itself when the table passes one, as V2 does', () => {
    expect(numberRangeFilterFn({ numTrees: 42 }, 'numTrees', ['', '70'])).toBe(true);
    expect(numberRangeFilterFn({ numShrubs: 42 }, 'numTrees', ['', '70'])).toBe(false);
  });
});
