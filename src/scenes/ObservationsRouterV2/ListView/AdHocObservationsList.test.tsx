import React from 'react';

import { screen, waitFor, within } from '@testing-library/react';

import { ALL_PLANTING_SITES } from 'src/hooks/useStickyPlantingSiteId';
import {
  BiomassStatsPayload,
  ExistingBiomassMeasurementPayload,
  ObservationMonitoringPlotResultsPayload,
  ObservationResultsPayload,
} from 'src/queries/generated/observations';
import strings from 'src/strings';
import { buildPlantingSite, buildUser, mockGet, renderWithProviders } from 'src/test-utils';

import ObservationFiltersProvider from '../ObservationFiltersProvider';
import AdHocObservationsList from './AdHocObservationsList';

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

const renderList = (observations: ObservationResultsPayload[], biomassCalculationsEnabled = true) => {
  sessionStorage.setItem(PLOT_TYPE_SESSION_KEY, 'adHoc');

  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', {
    preferences: { scheduledBiomassMonitoringObservations: biomassCalculationsEnabled },
  });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/tracking/sites', { sites: [buildPlantingSite({ id: 1 })] });
  mockGet('/api/v1/tracking/observations/results', { observations });
  // Reached by the export action the toolbar offers.
  mockGet('/api/v1/species', { species: [] });

  return renderWithProviders(
    <ObservationFiltersProvider>
      <AdHocObservationsList plantingSiteId={ALL_PLANTING_SITES} />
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

describe('AdHocObservationsList', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('shows the biomass calculations an ad-hoc plot reports', async () => {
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
    await user.click(screen.getByRole('button', { name: 'Show/Hide search' }));
    await user.type(await screen.findByPlaceholderText('Search'), term);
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

  it('leaves the biomass cells blank for a plant monitoring observation', async () => {
    renderList([buildPlantMonitoringObservation()]);

    const table = await screen.findByRole('table');
    await screen.findByRole('link', { name: `${PLOT_NUMBER}` });

    for (const header of biomassHeaders()) {
      expect(cellUnder(table, PLOT_ROW, header)).toBe('');
    }
  });
});
