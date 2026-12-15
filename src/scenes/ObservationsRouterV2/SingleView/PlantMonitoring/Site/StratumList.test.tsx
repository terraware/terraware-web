import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import {
  BiomassStatsPayload,
  ObservationMonitoringPlotResultsPayload,
  ObservationResultsPayload,
  ObservationStratumResultsPayload,
} from 'src/queries/generated/observations';
import { BIOMASS_STATS_COLUMN_IDS } from 'src/scenes/ObservationsRouterV2/biomassStatsColumns';
import strings from 'src/strings';
import { buildPlantingSite, buildUser, mockGet, renderWithProviders } from 'src/test-utils';
import { TABLES } from 'src/types/Tables';

import StratumList from './StratumList';

const { trackEvent } = rs.hoisted(() => ({ trackEvent: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => trackEvent }));

const OBSERVATION_ID = 55;
const PLANTING_SITE_ID = 1;

const biomassHeaders = () => [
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
];

const buildStratumResults = (name: string, biomassStats?: BiomassStatsPayload): ObservationStratumResultsPayload => ({
  areaHa: 10,
  biomassStats,
  completedTime: '2026-04-15T00:00:00Z',
  name,
  pending: false,
  species: [],
  stratumId: 3,
  substrata: [],
});

const renderStrata = (
  strata: ObservationStratumResultsPayload[],
  isBiomass: boolean,
  overrides: Partial<ObservationResultsPayload> = {}
) => {
  const observation: ObservationResultsPayload = {
    isAdHoc: false,
    observationId: OBSERVATION_ID,
    pending: false,
    plantingSiteId: PLANTING_SITE_ID,
    species: [],
    startDate: '2026-04-01',
    state: 'Completed',
    strata,
    type: isBiomass ? 'Biomass Measurements' : 'Monitoring',
    ...overrides,
  };

  mockGet(`/api/v1/tracking/observations/${OBSERVATION_ID}/results`, { observation });
  mockGet(`/api/v1/tracking/sites/${PLANTING_SITE_ID}`, { site: buildPlantingSite({ id: PLANTING_SITE_ID }) });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  // Reached by the toolbar's export action.
  mockGet('/api/v1/species', { species: [] });

  return renderWithProviders(<StratumList isBiomass={isBiomass} />, {
    path: APP_PATHS.OBSERVATION_DETAILS_V2,
    route: `/observations/${OBSERVATION_ID}`,
  });
};

/** MUI renders a sort-rank badge after each header's label, which lands in its text content. */
const headerLabels = (table: HTMLElement): string[] =>
  within(table)
    .getAllByRole('columnheader')
    .map((header) => (header.textContent ?? '').replace(/0$/, ''));

/** What a row shows in the column with the given header. */
const cellUnder = (table: HTMLElement, rowName: RegExp, header: string): string => {
  const index = headerLabels(table).indexOf(header);
  expect(index).not.toBe(-1);
  const cells = within(within(table).getByRole('row', { name: rowName })).getAllByRole('cell');
  return cells[index].textContent ?? '';
};

const showBiomassColumns = () => {
  localStorage.setItem(
    `${TABLES.biomassObservationStrata.storageKey}-columnVisibility`,
    JSON.stringify(Object.fromEntries(BIOMASS_STATS_COLUMN_IDS.map((id) => [id, true])))
  );
};

beforeEach(() => {
  trackEvent.mockClear();
});

describe('StratumList', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('hides calculated columns by default', async () => {
    renderStrata([buildStratumResults('Upper Slope', { numPlotsObserved: 3, numTrees: 42 })], true);
    await screen.findByRole('cell', { name: 'Upper Slope' });
    const table = await screen.findByRole('table');
    expect(headerLabels(table)).toEqual(expect.not.arrayContaining(biomassHeaders().slice(1)));
    expect(headerLabels(table)).toContain(strings.PLOTS_OBSERVED);
  });

  it('shows the biomass calculations a stratum reports', async () => {
    showBiomassColumns();
    renderStrata(
      [
        buildStratumResults('Upper Slope', {
          numPlotsObserved: 3,
          numTrees: 42,
          numShrubs: 17,
          numTreeSpecies: 5,
          numShrubSpecies: 2,
          numLargeTrees: 4,
          treesPerHectare: 125.5,
          shrubsPerHectare: 60.25,
          minTreeHeightM: 1.2,
          maxTreeHeightM: 18.75,
          meanTreeHeightM: 6,
          minTreeDbhCm: 3.4,
          maxTreeDbhCm: 72.1,
          meanTreeDbhCm: 21,
          meanHerbaceousCoverPercent: 33.3,
        }),
      ],
      true
    );

    const table = await screen.findByRole('table');
    await screen.findByRole('cell', { name: 'Upper Slope' });

    expect(headerLabels(table)).toEqual(expect.arrayContaining([strings.STRATUM, ...biomassHeaders()]));

    const value = (header: string) => cellUnder(table, /Upper Slope/, header);
    expect(value(strings.PLOTS_OBSERVED)).toBe('3');
    expect(value(strings.TREES)).toBe('42');
    expect(value(strings.SHRUBS)).toBe('17');
    expect(value(strings.TREE_SPECIES)).toBe('5');
    expect(value(strings.SHRUB_SPECIES)).toBe('2');
    expect(value(strings.LARGE_TREES)).toBe('4');
    expect(value(strings.MEAN_TREES_PER_HECTARE)).toBe('125.5');
    expect(value(strings.MEAN_SHRUBS_PER_HECTARE)).toBe('60.3');
    expect(value(strings.MIN_HEIGHT_M)).toBe('1.2');
    expect(value(strings.MAX_HEIGHT_M)).toBe('18.8');
    expect(value(strings.MIN_DBH_CM)).toBe('3.4');
    expect(value(strings.MAX_DBH_CM)).toBe('72.1');
    expect(value(strings.MEAN_HERBACEOUS_COVER_PERCENT)).toBe('33.3');
    // Rounded to one decimal place, with no trailing zero when the value is whole.
    expect(value(strings.MEAN_HEIGHT_M)).toBe('6');
    expect(value(strings.MEAN_DBH_CM)).toBe('21');
  });

  it('leaves the biomass cells blank for a stratum with no calculations yet', async () => {
    showBiomassColumns();
    renderStrata([buildStratumResults('Lower Slope')], true);

    const table = await screen.findByRole('table');
    await screen.findByRole('cell', { name: 'Lower Slope' });

    for (const header of biomassHeaders()) {
      expect(cellUnder(table, /Lower Slope/, header)).toBe('');
    }
  });

  it('offers an export of the calculations, and only for a biomass observation', async () => {
    renderStrata([buildStratumResults('Upper Slope')], true);

    await screen.findByRole('cell', { name: 'Upper Slope' });
    expect(screen.getByLabelText(strings.EXPORT)).toBeEnabled();
  });

  it('disables the export when the table has no rows', async () => {
    renderStrata([], true);

    await screen.findByRole('table');
    expect(screen.getByLabelText(strings.EXPORT)).toBeDisabled();
  });

  it('shows plant monitoring columns instead of the biomass ones', async () => {
    localStorage.setItem(
      `${TABLES.observationStrata.storageKey}_columnFilters`,
      JSON.stringify([{ id: 'plantingDensity', value: [null, null] }])
    );
    renderStrata(
      [
        { ...buildStratumResults('Upper Slope'), observedDensity: 1200, survivalRate: 80 },
        buildStratumResults('Lower Slope'),
      ],
      false
    );

    const table = await screen.findByRole('table');
    await screen.findByRole('cell', { name: 'Upper Slope' });
    expect(screen.getByRole('cell', { name: 'Lower Slope' })).toBeVisible();

    expect(headerLabels(table)).toEqual(expect.arrayContaining([strings.PLANT_DENSITY, strings.SURVIVAL_RATE]));
    expect(headerLabels(table)).toEqual(expect.not.arrayContaining(biomassHeaders()));

    expect(cellUnder(table, /Upper Slope/, strings.PLANT_DENSITY)).toBe('1200');
    expect(cellUnder(table, /Upper Slope/, strings.SURVIVAL_RATE)).toBe('80%');
    expect(screen.queryByLabelText(strings.EXPORT)).not.toBeInTheDocument();
  });
});

const buildMonitoringPlot = (
  monitoringPlotNumber: number,
  status: ObservationMonitoringPlotResultsPayload['status']
): ObservationMonitoringPlotResultsPayload => ({
  boundary: { type: 'Polygon', coordinates: [] },
  conditions: [],
  coordinates: [],
  isAdHoc: false,
  isPermanent: true,
  media: [],
  monitoringPlotId: monitoringPlotNumber,
  monitoringPlotName: `Plot ${monitoringPlotNumber}`,
  monitoringPlotNumber,
  overlappedByPlotIds: [],
  overlapsWithPlotIds: [],
  pending: false,
  photos: [],
  sizeMeters: 30,
  species: [],
  status,
});

const withPlots = (
  stratum: ObservationStratumResultsPayload,
  ...statuses: ObservationMonitoringPlotResultsPayload['status'][]
): ObservationStratumResultsPayload => ({
  ...stratum,
  substrata: [
    {
      areaHa: 10,
      monitoringPlots: statuses.map((status, index) => buildMonitoringPlot(index + 1, status)),
      name: 'Substratum A',
      pending: false,
      species: [],
    },
  ],
});

const eventsNamed = (name: MIXPANEL_EVENTS) =>
  trackEvent.mock.calls.filter(([eventName]) => eventName === name).map(([, properties]) => properties);

describe('StratumList analytics', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  const biomassContext = {
    table: 'strata',
    monitoring_type: 'Biomass Monitoring',
    org_id: 1,
    observation_id: OBSERVATION_ID,
    observation_state: 'Completed',
    is_partial: false,
  };

  it('reports the strata calculations as viewed once, when the table has rows', async () => {
    renderStrata([withPlots(buildStratumResults('Upper Slope'), 'Completed')], true);

    await screen.findByRole('cell', { name: 'Upper Slope' });

    await waitFor(() => expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([biomassContext]));
  });

  it('reports an observation that ended with an unobserved plot as partial', async () => {
    renderStrata([withPlots(buildStratumResults('Upper Slope'), 'Completed', 'Claimed')], true);

    await screen.findByRole('cell', { name: 'Upper Slope' });

    await waitFor(() =>
      expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([
        { ...biomassContext, is_partial: true },
      ])
    );
  });

  it('reports the monitoring type of a baseline survey', async () => {
    renderStrata([withPlots(buildStratumResults('Upper Slope'), 'Completed')], true, { type: 'Baseline Survey' });

    await screen.findByRole('cell', { name: 'Upper Slope' });

    await waitFor(() =>
      expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([
        { ...biomassContext, monitoring_type: 'Baseline Survey' },
      ])
    );
  });

  it('does not report a view of the plant monitoring table, which has no calculations', async () => {
    renderStrata([withPlots(buildStratumResults('Upper Slope'), 'Completed')], false);

    await screen.findByRole('cell', { name: 'Upper Slope' });

    expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([]);
  });

  it('reports the exported file with the number of rows the table is showing', async () => {
    const { user } = renderStrata(
      [
        withPlots(buildStratumResults('Upper Slope'), 'Completed'),
        withPlots(buildStratumResults('Lower Slope'), 'Completed'),
      ],
      true
    );

    await screen.findByRole('cell', { name: 'Upper Slope' });
    using download = rs.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await user.click(screen.getByLabelText(strings.EXPORT));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(download.mock.contexts[0]).toHaveAttribute(
      'download',
      expect.stringContaining(strings.STRATUM_LEVEL_CALCULATIONS_FILENAME_SUFFIX)
    );

    await waitFor(() =>
      expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_TABLE_EXPORTED)).toEqual([{ ...biomassContext, row_count: 2 }])
    );
  });
});
