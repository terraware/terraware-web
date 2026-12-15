import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import {
  BiomassStatsPayload,
  ObservationMonitoringPlotResultsPayload,
  ObservationResultsPayload,
} from 'src/queries/generated/observations';
import { BIOMASS_STATS_COLUMN_IDS } from 'src/scenes/ObservationsRouterV2/biomassStatsColumns';
import strings from 'src/strings';
import { buildPlantingSite, buildUser, mockGet, renderWithProviders } from 'src/test-utils';
import { TABLES } from 'src/types/Tables';

import MonitoringPlotList from './MonitoringPlotList';

const { trackEvent } = rs.hoisted(() => ({ trackEvent: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => trackEvent }));

const OBSERVATION_ID = 55;
const PLANTING_SITE_ID = 1;
const STRATUM_NAME = 'Upper Slope';

const biomassHeaders = () => [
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

const buildMonitoringPlotResults = (
  monitoringPlotNumber: number,
  overrides: Partial<ObservationMonitoringPlotResultsPayload> = {}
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
  status: 'Completed',
  ...overrides,
});

const renderPlots = (monitoringPlots: ObservationMonitoringPlotResultsPayload[], isBiomass: boolean, locale = 'en') => {
  const observation: ObservationResultsPayload = {
    isAdHoc: false,
    observationId: OBSERVATION_ID,
    pending: false,
    plantingSiteId: PLANTING_SITE_ID,
    species: [],
    startDate: '2026-04-01',
    state: 'Completed',
    strata: [
      {
        areaHa: 10,
        completedTime: '2026-04-15T00:00:00Z',
        name: STRATUM_NAME,
        pending: false,
        species: [],
        stratumId: 3,
        substrata: [
          {
            areaHa: 10,
            monitoringPlots,
            name: 'Substratum A',
            pending: false,
            species: [],
          },
        ],
      },
    ],
    type: isBiomass ? 'Biomass Measurements' : 'Monitoring',
  };

  mockGet(`/api/v1/tracking/observations/${OBSERVATION_ID}/results`, { observation });
  mockGet(`/api/v1/tracking/sites/${PLANTING_SITE_ID}`, { site: buildPlantingSite({ id: PLANTING_SITE_ID }) });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  // Reached by the toolbar's export action.
  mockGet('/api/v1/species', { species: [] });

  return renderWithProviders(<MonitoringPlotList isBiomass={isBiomass} />, {
    localization: { activeLocale: locale, selectedLocale: locale },
    path: APP_PATHS.OBSERVATION_STRATUM_DETAILS_V2,
    route: `/observations/${OBSERVATION_ID}/stratum/${encodeURIComponent(STRATUM_NAME)}`,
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
    `${TABLES.biomassObservationMonitoringPlots.storageKey}-columnVisibility`,
    JSON.stringify(Object.fromEntries(BIOMASS_STATS_COLUMN_IDS.map((id) => [id, true])))
  );
};

beforeEach(() => {
  trackEvent.mockClear();
});

describe('MonitoringPlotList', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('hides calculated columns by default', async () => {
    renderPlots([buildMonitoringPlotResults(1234, { biomassStats: { numTrees: 42 } })], true);
    await screen.findByRole('link', { name: '1234' });
    const table = await screen.findByRole('table');
    expect(headerLabels(table)).toEqual(expect.not.arrayContaining(biomassHeaders()));
  });

  it('shows the biomass calculations a monitoring plot reports', async () => {
    showBiomassColumns();
    localStorage.setItem(
      `${TABLES.biomassObservationMonitoringPlots.storageKey}-columnOrder`,
      JSON.stringify(['actionsMenu', 'numTrees'])
    );
    const biomassStats: BiomassStatsPayload = {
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
    };

    renderPlots([buildMonitoringPlotResults(1234, { biomassStats, completedTime: '2026-04-15T00:00:00Z' })], true);

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: '1234' });

    expect(headerLabels(table)).toEqual(expect.arrayContaining([strings.MONITORING_PLOT, ...biomassHeaders()]));
    const cells = within(within(table).getByRole('row', { name: /1234/ })).getAllByRole('cell');
    expect(within(cells[cells.length - 1]).getByRole('button')).toBeInTheDocument();

    const value = (header: string) => cellUnder(table, /1234/, header);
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

  it('does not offer the stratum-only plots observed count for a single plot', async () => {
    renderPlots([buildMonitoringPlotResults(1234, { biomassStats: { numPlotsObserved: 1, numTrees: 42 } })], true);

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: '1234' });

    expect(headerLabels(table)).toEqual(expect.not.arrayContaining([strings.PLOTS_OBSERVED]));
  });

  // A maximum-only filter used to keep these, because the default range filter compares a missing
  // value as an empty string, which sorts below any maximum.
  it('leaves a plot with no measurement out of a maximum-only filter', async () => {
    localStorage.setItem(
      `${TABLES.biomassObservationMonitoringPlots.storageKey}_columnFilters`,
      JSON.stringify([{ id: 'numTrees', value: ['', '70'] }])
    );

    renderPlots(
      [
        buildMonitoringPlotResults(1234, { biomassStats: { numTrees: 42 }, completedTime: '2026-04-15T00:00:00Z' }),
        buildMonitoringPlotResults(5678, { completedTime: '2026-04-15T00:00:00Z' }),
      ],
      true
    );

    await screen.findByRole('link', { name: '1234' });
    expect(screen.queryByRole('link', { name: '5678' })).not.toBeInTheDocument();
  });

  // The filter receives the typed text, so a French maximum arrives as "1,5".
  it('reads a maximum written with a decimal comma', async () => {
    localStorage.setItem(
      `${TABLES.biomassObservationMonitoringPlots.storageKey}_columnFilters`,
      JSON.stringify([{ id: 'maxTreeHeightM', value: ['', '1,5'] }])
    );

    renderPlots(
      [
        buildMonitoringPlotResults(1234, {
          biomassStats: { maxTreeHeightM: 1.2 },
          completedTime: '2026-04-15T00:00:00Z',
        }),
        buildMonitoringPlotResults(5678, {
          biomassStats: { maxTreeHeightM: 9 },
          completedTime: '2026-04-15T00:00:00Z',
        }),
      ],
      true,
      'fr'
    );

    await screen.findByRole('link', { name: '1234' });
    expect(screen.queryByRole('link', { name: '5678' })).not.toBeInTheDocument();
  });

  // A limit that cannot be read is still a limit, so it must not quietly show rows outside it.
  it('shows nothing for a maximum it cannot read', async () => {
    localStorage.setItem(
      `${TABLES.biomassObservationMonitoringPlots.storageKey}_columnFilters`,
      JSON.stringify([{ id: 'maxTreeHeightM', value: ['', 'tall'] }])
    );

    renderPlots([buildMonitoringPlotResults(1234, { biomassStats: { maxTreeHeightM: 1.2 } })], true, 'fr');

    await screen.findByRole('table');
    expect(screen.queryByRole('link', { name: '1234' })).not.toBeInTheDocument();
  });

  it('leaves the biomass cells blank for a plot with no calculations yet', async () => {
    showBiomassColumns();
    renderPlots([buildMonitoringPlotResults(1234, { status: 'Claimed' })], true);

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: '1234' });

    for (const header of biomassHeaders()) {
      expect(cellUnder(table, /1234/, header)).toBe('');
    }
  });

  it('offers an export of the calculations, and only for a biomass observation', async () => {
    renderPlots([buildMonitoringPlotResults(1234, { completedTime: '2026-04-15T00:00:00Z' })], true);

    await screen.findByRole('link', { name: '1234' });
    expect(screen.getByLabelText(strings.EXPORT)).toBeEnabled();
  });

  it('disables the export when the table has no rows', async () => {
    renderPlots([], true);

    await screen.findByRole('table');
    expect(screen.getByLabelText(strings.EXPORT)).toBeDisabled();
  });

  it('shows plant monitoring columns instead of the biomass ones', async () => {
    renderPlots(
      [
        buildMonitoringPlotResults(1234, {
          completedTime: '2026-04-15T00:00:00Z',
          plantingDensity: 1200,
          survivalRate: 80,
        }),
      ],
      false
    );

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: '1234' });

    expect(headerLabels(table)).toEqual(expect.arrayContaining([strings.PLANT_DENSITY, strings.SURVIVAL_RATE]));
    expect(headerLabels(table)).toEqual(expect.not.arrayContaining(biomassHeaders()));

    expect(cellUnder(table, /1234/, strings.PLANT_DENSITY)).toBe('1200');
    expect(cellUnder(table, /1234/, strings.SURVIVAL_RATE)).toBe('80%');
    expect(screen.queryByLabelText(strings.EXPORT)).not.toBeInTheDocument();
  });
});

const eventsNamed = (name: MIXPANEL_EVENTS) =>
  trackEvent.mock.calls.filter(([eventName]) => eventName === name).map(([, properties]) => properties);

describe('MonitoringPlotList analytics', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  const biomassContext = {
    table: 'monitoring_plots',
    monitoring_type: 'Biomass Monitoring',
    org_id: 1,
    observation_id: OBSERVATION_ID,
    observation_state: 'Completed',
    is_partial: false,
  };

  it('reports the monitoring plot calculations as viewed once, when the table has rows', async () => {
    renderPlots([buildMonitoringPlotResults(1234, { completedTime: '2026-04-15T00:00:00Z' })], true);

    await screen.findByRole('link', { name: '1234' });

    await waitFor(() => expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([biomassContext]));
  });

  it('does not report a view of the plant monitoring table, which has no calculations', async () => {
    renderPlots([buildMonitoringPlotResults(1234, { completedTime: '2026-04-15T00:00:00Z' })], false);

    await screen.findByRole('link', { name: '1234' });

    expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([]);
  });

  it('reports the exported file with the number of rows the table is showing', async () => {
    const { user } = renderPlots(
      [
        buildMonitoringPlotResults(1234, { completedTime: '2026-04-15T00:00:00Z' }),
        buildMonitoringPlotResults(5678, { completedTime: '2026-04-15T00:00:00Z' }),
      ],
      true
    );

    await screen.findByRole('link', { name: '1234' });
    using download = rs.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await user.click(screen.getByLabelText(strings.EXPORT));
    await waitFor(() => expect(download).toHaveBeenCalledTimes(1));
    expect(download.mock.contexts[0]).toHaveAttribute(
      'download',
      expect.stringContaining(strings.PLOT_LEVEL_CALCULATIONS_FILENAME_SUFFIX)
    );

    await waitFor(() =>
      expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_TABLE_EXPORTED)).toEqual([{ ...biomassContext, row_count: 2 }])
    );
  });
});
