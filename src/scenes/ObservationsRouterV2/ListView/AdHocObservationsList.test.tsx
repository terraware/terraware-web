import React from 'react';

import { rs } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { ALL_PLANTING_SITES, type PlantingSiteId } from 'src/hooks/useStickyPlantingSiteId';
import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import {
  BiomassStatsPayload,
  ExistingBiomassMeasurementPayload,
  ObservationMonitoringPlotResultsPayload,
  ObservationResultsPayload,
} from 'src/queries/generated/observations';
import { BIOMASS_STATS_COLUMN_IDS } from 'src/scenes/ObservationsRouterV2/biomassStatsColumns';
import strings from 'src/strings';
import { buildPlantingSite, buildUser, mockGet, mockPost, renderWithProviders } from 'src/test-utils';
import { TABLES } from 'src/types/Tables';

import ObservationFiltersProvider from '../ObservationFiltersProvider';
import AdHocObservationsList from './AdHocObservationsList';

const { trackEvent, downloadZipFile } = rs.hoisted(() => ({ trackEvent: rs.fn(), downloadZipFile: rs.fn() }));
rs.mock('src/hooks/useTrackEvent', () => ({ useTrackEvent: () => trackEvent }));
rs.mock('src/utils/downloadZipFile', () => ({ default: downloadZipFile, downloadBlob: rs.fn() }));

const PLOT_NUMBER = 1234;
const PLOT_ROW = /1234/;

// The ad-hoc table is shown for the ad-hoc plot type, which the provider restores from here. With
// the assigned plot type it would filter down to plant monitoring observations only.
const PLOT_TYPE_SESSION_KEY = 'plot-selection';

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

const buildBiomassMeasurements = (): ExistingBiomassMeasurementPayload => ({
  additionalSpecies: [],
  forestType: 'Terrestrial',
  herbaceousCoverPercent: 33,
  quadrats: [],
  smallTreeCountHigh: 0,
  smallTreeCountLow: 0,
  soilAssessment: 'Dry',
  totalDead: 3,
  totalLive: 42,
  treeSpecies: [],
  treeSpeciesCount: 5,
  trees: [],
});

const buildAdHocPlot = (
  overrides: Partial<ObservationMonitoringPlotResultsPayload> = {}
): ObservationMonitoringPlotResultsPayload => ({
  boundary: { type: 'Polygon', coordinates: [] },
  completedTime: '2026-04-15T00:00:00Z',
  conditions: [],
  coordinates: [],
  isAdHoc: true,
  isPermanent: false,
  media: [],
  monitoringPlotId: 7,
  monitoringPlotName: `Plot ${PLOT_NUMBER}`,
  monitoringPlotNumber: PLOT_NUMBER,
  overlappedByPlotIds: [],
  overlapsWithPlotIds: [],
  pending: false,
  photos: [],
  sizeMeters: 30,
  species: [],
  status: 'Completed',
  ...overrides,
});

const buildBiomassObservation = (biomassStats?: BiomassStatsPayload): ObservationResultsPayload => ({
  adHocPlot: buildAdHocPlot({ biomassMeasurements: buildBiomassMeasurements(), biomassStats }),
  completedTime: '2026-04-15T00:00:00Z',
  isAdHoc: true,
  observationId: 55,
  pending: false,
  plantingSiteId: 1,
  species: [],
  startDate: '2026-04-01',
  state: 'Completed',
  strata: [],
  type: 'Biomass Measurements',
});

const buildPlantMonitoringObservation = (): ObservationResultsPayload => ({
  adHocPlot: buildAdHocPlot({ totalPlants: 12, totalSpecies: 3 }),
  completedTime: '2026-04-15T00:00:00Z',
  isAdHoc: true,
  observationId: 56,
  pending: false,
  plantingSiteId: 1,
  species: [],
  startDate: '2026-04-01',
  state: 'Completed',
  strata: [],
  type: 'Monitoring',
});

const renderList = (
  observations: ObservationResultsPayload[],
  biomassCalculationsEnabled = true,
  editableTableV2 = false,
  plantingSiteId: PlantingSiteId = ALL_PLANTING_SITES
) => {
  sessionStorage.setItem(PLOT_TYPE_SESSION_KEY, 'adHoc');

  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', {
    preferences: { editableTableV2, scheduledBiomassMonitoringObservations: biomassCalculationsEnabled },
  });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/tracking/sites', { sites: [buildPlantingSite({ id: 1 })] });
  mockGet('/api/v1/tracking/observations/results', { observations });
  // Reached by the export action the toolbar offers.
  mockGet('/api/v1/species', { species: [] });
  // The archive's biomass files come from the search endpoint.
  mockPost('/api/v1/search', { results: [] });

  return renderWithProviders(
    <ObservationFiltersProvider>
      <AdHocObservationsList plantingSiteId={plantingSiteId} />
    </ObservationFiltersProvider>
  );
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
    `${TABLES.adHocObservations.storageKey}-columnVisibility`,
    JSON.stringify(Object.fromEntries(BIOMASS_STATS_COLUMN_IDS.map((id) => [id, true])))
  );
};

beforeEach(() => {
  trackEvent.mockClear();
});

describe('AdHocObservationsList', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('hides calculated columns by default', async () => {
    renderList([buildBiomassObservation({ numTrees: 42 })]);
    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });
    const table = await screen.findByRole('table');
    expect(headerLabels(table)).toEqual(expect.not.arrayContaining(biomassHeaders()));
  });

  it('shows the biomass calculations an ad-hoc plot reports', async () => {
    showBiomassColumns();
    renderList([
      buildBiomassObservation({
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
    ]);

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });

    expect(headerLabels(table)).toEqual(expect.arrayContaining(biomassHeaders()));

    const value = (header: string) => cellUnder(table, PLOT_ROW, header);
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
    renderList([buildBiomassObservation({ numPlotsObserved: 1, numTrees: 42 })]);

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });

    expect(headerLabels(table)).toEqual(expect.not.arrayContaining([strings.PLOTS_OBSERVED]));
  });

  it('keeps the calculations out of the table while the biomass feature is off', async () => {
    renderList([buildBiomassObservation({ numTrees: 42 })], false);

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });

    expect(headerLabels(table)).toEqual(expect.not.arrayContaining(biomassHeaders()));
  });

  const searchFor = async (user: ReturnType<typeof renderList>['user'], term: string) => {
    await user.click(screen.getByRole('button', { name: /show.*hide search/i }));
    await user.type(await screen.findByPlaceholderText(/search/i), term);
  };

  // The first plot decides which columns take part in search, and a plant monitoring plot has no
  // calculations at all.
  it('finds a biomass plot by a calculation even when the first plot has none', async () => {
    const { user } = renderList([
      buildPlantMonitoringObservation(),
      {
        ...buildBiomassObservation({ numShrubs: 74 }),
        adHocPlot: buildAdHocPlot({
          biomassMeasurements: buildBiomassMeasurements(),
          biomassStats: { numShrubs: 74 },
          monitoringPlotNumber: 5678,
        }),
        observationId: 57,
      },
    ]);

    await screen.findByRole('link', { name: '5678' });
    await searchFor(user, '74');

    await waitFor(() => expect(screen.queryByRole('link', { name: `${PLOT_NUMBER}` })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: '5678' })).toBeInTheDocument();
  });

  it('finds a plot by the rounded value its cell shows', async () => {
    const { user } = renderList([
      {
        ...buildBiomassObservation({ shrubsPerHectare: 60.25 }),
        adHocPlot: buildAdHocPlot({
          biomassMeasurements: buildBiomassMeasurements(),
          biomassStats: { shrubsPerHectare: 60.25 },
          monitoringPlotNumber: 5678,
        }),
        observationId: 57,
      },
      buildPlantMonitoringObservation(),
    ]);

    await screen.findByRole('link', { name: '5678' });
    await searchFor(user, '60.3');

    await waitFor(() => expect(screen.queryByRole('link', { name: `${PLOT_NUMBER}` })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: '5678' })).toBeInTheDocument();
  });

  // The description comes from biomass data, so a plant monitoring plot has none. Deciding from the
  // first row alone would drop the column out of search entirely.
  it.each([false, true])('finds a later plot by its description, with V2: %s', async (editableTableV2) => {
    const { user } = renderList(
      [
        buildPlantMonitoringObservation(),
        {
          ...buildBiomassObservation({ numTrees: 42 }),
          adHocPlot: buildAdHocPlot({
            biomassMeasurements: { ...buildBiomassMeasurements(), description: 'Creek restoration' },
            biomassStats: { numTrees: 42 },
            monitoringPlotNumber: 5678,
          }),
          observationId: 57,
        },
      ],
      true,
      editableTableV2
    );

    await screen.findByRole('link', { name: '5678' });
    await searchFor(user, 'Creek restoration');

    await waitFor(() => expect(screen.queryByRole('link', { name: `${PLOT_NUMBER}` })).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: '5678' })).toBeInTheDocument();
  });

  // The old table's matcher reads a missing value as the text "undefined", so a blank calculation
  // cell would otherwise match a search for part of that word.
  it('does not match a blank calculation cell as the word undefined', async () => {
    const { user } = renderList([
      buildPlantMonitoringObservation(),
      {
        ...buildBiomassObservation({ numTrees: 42 }),
        adHocPlot: buildAdHocPlot({
          biomassMeasurements: buildBiomassMeasurements(),
          biomassStats: { numTrees: 42 },
          monitoringPlotNumber: 5678,
        }),
        observationId: 57,
      },
    ]);

    await screen.findByRole('link', { name: '5678' });
    await searchFor(user, 'fine');

    await waitFor(() => expect(screen.queryByRole('link', { name: '5678' })).not.toBeInTheDocument());
    expect(screen.queryByRole('link', { name: `${PLOT_NUMBER}` })).not.toBeInTheDocument();
  });

  it('leaves the biomass cells blank for a plant monitoring observation', async () => {
    showBiomassColumns();
    renderList([buildPlantMonitoringObservation()]);

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });

    for (const header of biomassHeaders()) {
      expect(cellUnder(table, PLOT_ROW, header)).toBe('');
    }
  });
});

const eventsNamed = (name: MIXPANEL_EVENTS) =>
  trackEvent.mock.calls.filter(([eventName]) => eventName === name).map(([, properties]) => properties);

describe('AdHocObservationsList analytics', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('reports the ad hoc plot calculations as viewed once, across every planting site', async () => {
    renderList([buildBiomassObservation({ numTrees: 42 })]);

    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });

    await waitFor(() =>
      expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([
        { table: 'ad_hoc_plots', monitoring_type: 'Ad Hoc', org_id: 1 },
      ])
    );
  });

  it('reports the planting site the list is scoped to', async () => {
    renderList([buildBiomassObservation({ numTrees: 42 })], true, false, 1);

    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });

    await waitFor(() =>
      expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([
        { table: 'ad_hoc_plots', monitoring_type: 'Ad Hoc', org_id: 1, planting_site_id: 1 },
      ])
    );
  });

  it('does not report a view while the biomass feature is off', async () => {
    renderList([buildBiomassObservation({ numTrees: 42 })], false);

    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });

    expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([]);
  });

  it('reports an export with the rows the download covered', async () => {
    const { user } = renderList([buildBiomassObservation({ numTrees: 42 })], true, false, 1);

    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });
    await user.click(screen.getByLabelText(strings.EXPORT));

    await waitFor(() =>
      expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_TABLE_EXPORTED)).toEqual([
        { table: 'ad_hoc_plots', monitoring_type: 'Ad Hoc', org_id: 1, planting_site_id: 1, row_count: 1 },
      ])
    );
  });

  // The plant monitoring CSV reads the plot's corners, so this one needs a real boundary.
  const plantMonitoringWithBoundary = (): ObservationResultsPayload => ({
    ...buildPlantMonitoringObservation(),
    adHocPlot: buildAdHocPlot({
      totalPlants: 12,
      totalSpecies: 3,
      boundary: {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
            [0, 0],
          ],
        ],
      },
    }),
  });

  it('counts only the plots the calculations file covered', async () => {
    const { user } = renderList(
      [
        plantMonitoringWithBoundary(),
        {
          ...buildBiomassObservation({ numTrees: 42 }),
          adHocPlot: buildAdHocPlot({
            biomassMeasurements: buildBiomassMeasurements(),
            biomassStats: { numTrees: 42 },
            monitoringPlotNumber: 5678,
          }),
          observationId: 57,
        },
      ],
      true,
      false,
      1
    );

    await screen.findByRole('link', { name: '5678' });
    await user.click(screen.getByLabelText(strings.EXPORT));

    await waitFor(() =>
      expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_TABLE_EXPORTED)).toEqual([
        { table: 'ad_hoc_plots', monitoring_type: 'Ad Hoc', org_id: 1, planting_site_id: 1, row_count: 1 },
      ])
    );
  });

  it('does not report an export of a list with no biomass plots', async () => {
    const { user } = renderList([plantMonitoringWithBoundary()], true, false, 1);

    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });
    await user.click(screen.getByLabelText(strings.EXPORT));

    await waitFor(() => expect(downloadZipFile).toHaveBeenCalled());
    expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_TABLE_EXPORTED)).toEqual([]);
  });

  // The archive carries no calculations while the feature is off, so neither event should claim it did.
  it('does not report an export while the biomass feature is off', async () => {
    const { user } = renderList([buildBiomassObservation({ numTrees: 42 })], false, false, 1);

    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });
    await user.click(screen.getByLabelText(strings.EXPORT));

    await waitFor(() => expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_CALCULATIONS_VIEWED)).toEqual([]));
    expect(eventsNamed(MIXPANEL_EVENTS.OBSERVATION_TABLE_EXPORTED)).toEqual([]);
  });
});
