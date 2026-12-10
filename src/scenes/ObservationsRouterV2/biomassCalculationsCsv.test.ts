import JSZip from 'jszip';

import { ObservationResultsPayload } from 'src/queries/generated/observations';
import strings from 'src/strings';
import { createZipFile } from 'src/utils/downloadZipFile';

import {
  getPlotCalculationsRows,
  getStratumCalculationsRows,
  makeAdHocPlotCalculationsCsv,
  makePlotCalculationsCsv,
  makeStratumCalculationsCsv,
} from './biomassCalculationsCsv';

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

const stratumWithPlot = (name: string, plot: Record<string, unknown>) =>
  ({
    areaHa: 10,
    name,
    pending: false,
    species: [],
    substrata: [{ name: `${name} substratum`, monitoringPlots: [plot], species: [] }],
  }) as unknown as ObservationResultsPayload['strata'][number];

describe('getPlotCalculationsRows', () => {
  it('flattens every plot of the observation and labels it the way the table does', () => {
    const rows = getPlotCalculationsRows(
      observationWithStrata([
        stratumWithPlot('Upper Slope', {
          monitoringPlotNumber: 12,
          completedTime: '2026-04-15T00:00:00Z',
          status: 'Completed',
          isPermanent: true,
          species: [],
          biomassStats: { numTrees: 42 },
        }),
      ]),
      strings,
      'UTC'
    );

    expect(rows).toEqual([
      expect.objectContaining({
        monitoringPlotNumber: 12,
        stratumName: 'Upper Slope',
        substratumName: 'Upper Slope substratum',
        dateObserved: '2026-04-15',
        status: strings.COMPLETED,
        plotType: strings.PERMANENT,
        numTrees: 42,
      }),
    ]);
  });

  it('leaves a plot that has not been observed without a date or calculations', () => {
    const [row] = getPlotCalculationsRows(
      observationWithStrata([
        stratumWithPlot('Upper Slope', {
          monitoringPlotNumber: 12,
          status: 'Claimed',
          isPermanent: false,
          species: [],
        }),
      ]),
      strings,
      'UTC'
    );

    expect(row.dateObserved).toBeUndefined();
    expect(row.numTrees).toBeUndefined();
    expect(row.plotType).toBe(strings.TEMPORARY);
  });
});

describe('makePlotCalculationsCsv', () => {
  const plotRow = (overrides = {}) => ({
    monitoringPlotNumber: 12,
    stratumName: 'Upper Slope',
    substratumName: 'North',
    status: strings.COMPLETED,
    plotType: strings.PERMANENT,
    ...overrides,
  });

  it('writes the plot columns and every calculation, but not the stratum-only plot count', async () => {
    const [header] = (await makePlotCalculationsCsv([], strings).text()).split('\n');

    for (const label of [
      strings.MONITORING_PLOT,
      strings.STRATUM,
      strings.SUBSTRATUM,
      strings.TREES,
      strings.MEAN_DBH_CM,
    ]) {
      expect(header).toContain(label);
    }
    expect(header).not.toContain(strings.PLOTS_OBSERVED);
  });

  it('writes the calculations of a plot', async () => {
    const text = await makePlotCalculationsCsv([plotRow({ numTrees: 42, meanTreeDbhCm: 21.4 })], strings).text();

    expect(text).toContain('42');
    expect(text).toContain('21.4');
  });

  it('keeps names a spreadsheet would run from opening as formulas', async () => {
    const text = await makePlotCalculationsCsv(
      [plotRow({ stratumName: '=HYPERLINK("evil")', substratumName: '+1' })],
      strings
    ).text();

    expect(text).toContain("'=HYPERLINK");
    expect(text).toContain("'+1");
  });
});

// createZipFile puts a UTF-8 marker on every .csv entry, and the builders already put one on the
// blob, so an entry that went in as a blob would carry two and the stray one would become part of
// the first column's name.
describe('calculation CSVs inside an archive', () => {
  it('carries one UTF-8 byte order mark when the CSV goes in as text', async () => {
    const archive = await createZipFile({
      dirName: 'Site',
      suffix: '.csv',
      files: [
        { fileName: 'Stratum-Level-Calculations', content: await makeStratumCalculationsCsv([], strings).text() },
      ],
    });

    const zip = await JSZip.loadAsync(archive);
    const bytes = await zip.file('Site/Stratum-Level-Calculations.csv')!.async('uint8array');

    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    expect(Array.from(bytes.slice(3, 6))).not.toEqual([0xef, 0xbb, 0xbf]);
  });
});

describe('makeAdHocPlotCalculationsCsv', () => {
  it('writes the ad hoc plots table columns and every calculation', async () => {
    const [header] = (await makeAdHocPlotCalculationsCsv([], strings).text()).split('\n');

    for (const label of [
      strings.PLOT,
      strings.PLANTING_SITE,
      strings.STRATUM,
      strings.SUBSTRATUM,
      strings.PLOT_DESCRIPTION,
      strings.DATE_OBSERVED,
      strings.LIVE_PLANTS,
      strings.TREES,
      strings.MEAN_HERBACEOUS_COVER_PERCENT,
    ]) {
      expect(header).toContain(label);
    }
    expect(header).not.toContain(strings.PLOTS_OBSERVED);
  });

  it('writes the calculations of a plot and escapes the names a spreadsheet would run', async () => {
    const text = await makeAdHocPlotCalculationsCsv(
      [{ monitoringPlotNumber: 7, plantingSiteName: '=cmd', numTrees: 42, meanTreeHeightM: 6 }],
      strings
    ).text();

    expect(text).toContain('42');
    expect(text).toContain("'=cmd");
  });
});
