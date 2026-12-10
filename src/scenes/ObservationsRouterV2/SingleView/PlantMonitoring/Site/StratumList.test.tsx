import React from 'react';

import { screen, within } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import {
  BiomassStatsPayload,
  ObservationResultsPayload,
  ObservationStratumResultsPayload,
} from 'src/queries/generated/observations';
import strings from 'src/strings';
import { buildPlantingSite, buildUser, mockGet, renderWithProviders } from 'src/test-utils';

import StratumList from './StratumList';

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

const renderStrata = (strata: ObservationStratumResultsPayload[], isBiomass: boolean) => {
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

describe('StratumList', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('shows the biomass calculations a stratum reports', async () => {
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
    renderStrata([{ ...buildStratumResults('Upper Slope'), observedDensity: 1200, survivalRate: 80 }], false);

    const table = await screen.findByRole('table');
    await screen.findByRole('cell', { name: 'Upper Slope' });

    expect(headerLabels(table)).toEqual(expect.arrayContaining([strings.PLANT_DENSITY, strings.SURVIVAL_RATE]));
    expect(headerLabels(table)).toEqual(expect.not.arrayContaining(biomassHeaders()));

    expect(cellUnder(table, /Upper Slope/, strings.PLANT_DENSITY)).toBe('1200');
    expect(cellUnder(table, /Upper Slope/, strings.SURVIVAL_RATE)).toBe('80%');
    expect(screen.queryByLabelText(strings.EXPORT)).not.toBeInTheDocument();
  });
});
