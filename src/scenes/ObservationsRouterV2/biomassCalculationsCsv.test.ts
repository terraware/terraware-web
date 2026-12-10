import { ObservationResultsPayload } from 'src/queries/generated/observations';
import strings from 'src/strings';

import { getStratumCalculationsRows, makeStratumCalculationsCsv } from './biomassCalculationsCsv';

const observationWithStrata = (strata: ObservationResultsPayload['strata']): ObservationResultsPayload => ({
  isAdHoc: false,
  observationId: 1,
  pending: false,
  plantingSiteId: 1,
  species: [],
  startDate: '2026-04-01',
  state: 'Completed',
  strata,
  type: 'Biomass Measurements',
});

const stratum = (name: string, biomassStats?: Record<string, number>) =>
  ({
    areaHa: 10,
    biomassStats,
    name,
    pending: false,
    species: [],
    substrata: [],
  }) as unknown as ObservationResultsPayload['strata'][number];

describe('getStratumCalculationsRows', () => {
  it('carries the calculations the server reported for each stratum', () => {
    const rows = getStratumCalculationsRows(
      observationWithStrata([
        stratum('Upper Slope', { numPlotsObserved: 3, numTrees: 42, treesPerHectare: 125.5 }),
        stratum('Lower Slope'),
      ])
    );

    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ stratumName: 'Upper Slope', numPlotsObserved: 3, numTrees: 42 });
    expect(rows[1].stratumName).toBe('Lower Slope');
    expect(rows[1].numTrees).toBeUndefined();
  });
});

describe('makeStratumCalculationsCsv', () => {
  const csvText = async (rows: Parameters<typeof makeStratumCalculationsCsv>[0]) =>
    makeStratumCalculationsCsv(rows, strings).text();

  it('writes a header for every calculation, including the stratum-only plot count', async () => {
    const [header] = (await csvText([])).split('\n');

    for (const label of [
      strings.STRATUM,
      strings.LIVE_PLANTS,
      strings.TOTAL_PLANTS,
      strings.SPECIES,
      strings.PLOTS_OBSERVED,
      strings.TREES,
      strings.SHRUBS,
      strings.TREE_SPECIES,
      strings.SHRUB_SPECIES,
      strings.LARGE_TREES,
      strings.MEAN_TREES_PER_HECTARE,
      strings.MEAN_SHRUBS_PER_HECTARE,
      strings.MIN_HEIGHT_M,
      strings.MAX_HEIGHT_M,
      strings.MEAN_HEIGHT_M,
      strings.MIN_DBH_CM,
      strings.MAX_DBH_CM,
      strings.MEAN_DBH_CM,
      strings.MEAN_HERBACEOUS_COVER_PERCENT,
    ]) {
      expect(header).toContain(label);
    }
  });

  it('writes the values of a stratum and leaves the ones it has no calculations for empty', async () => {
    const text = await csvText([
      { stratumName: 'Upper Slope', totalLive: 7, numTrees: 42, treesPerHectare: 125.5 },
      { stratumName: 'Lower Slope' },
    ]);
    const [, upper, lower] = text.split('\n');

    expect(upper).toContain('Upper Slope');
    expect(upper).toContain('42');
    expect(upper).toContain('125.5');
    expect(lower.replace(/[,\s]/g, '')).toBe('LowerSlope');
  });

  // Reading the blob as text would drop the marker, so the bytes are what has to be checked.
  it('starts with one UTF-8 byte order mark, which is how Excel knows the encoding', async () => {
    const bytes = new Uint8Array(await makeStratumCalculationsCsv([{ stratumName: 'Espèces' }], strings).arrayBuffer());

    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(Array.from(bytes.slice(3, 6))).not.toEqual([0xef, 0xbb, 0xbf]);
  });

  it('keeps a stratum name a spreadsheet would run from opening as a formula', async () => {
    const text = await csvText([{ stratumName: '=HYPERLINK("evil")' }]);

    expect(text).toContain("'=HYPERLINK");
  });
});
