import React from 'react';

import { screen, within } from '@testing-library/react';

import strings from 'src/strings';
import { buildSpecies, mockGet, renderWithProviders } from 'src/test-utils';

import PermanentPlotsTab from './PermanentPlotsTab';
import TemporaryPlotsTab from './TemporaryPlotsTab';
import { PlotsWithObservationsSearchResult } from './types';

const plot: PlotsWithObservationsSearchResult = {
  id: 7,
  name: '7',
  substratum_name: 'North',
  substratum_stratum_name: 'A',
  substratum_stratum_id: '5',
  observationPlots: [
    {
      observation_id: '12',
      observation_startDate: '2026-03-10',
      observation_completedTime: '2026-03-10T12:00:00Z',
      isPermanent: 'true',
    },
  ],
};

const densities = [
  { speciesId: 1, density: 200, plotDensity: 200 },
  { speciesId: 2, density: 100, plotDensity: 100 },
];

beforeEach(() => {
  mockGet('/api/v1/species', {
    species: [
      buildSpecies({ id: 1, scientificName: 'Metrosideros polymorpha' }),
      buildSpecies({ id: 2, scientificName: 'Acacia koa' }),
    ],
  });
});

describe('PermanentPlotsTab', () => {
  it('explains when there are no permanent plots', () => {
    renderWithProviders(<PermanentPlotsTab plantingSiteId={3} plotsWithObservations={[]} />);
    expect(screen.getByText(strings.NO_PERMANENT_PLOTS_FOR_SURVIVAL_RATE_CALCULATION)).toBeInTheDocument();
  });

  it('shows observation data and sorted species densities for the matching plot', async () => {
    renderWithProviders(
      <PermanentPlotsTab
        plantingSiteId={3}
        plotsWithObservations={[plot]}
        t0Plots={[{ monitoringPlotId: 7, observationId: 12, densityData: densities }]}
      />
    );

    expect(screen.getByText(strings.T0_DATA_IS_SET)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'March 2026' })).toHaveAttribute('href', expect.stringContaining('/12'));
    await screen.findByText('Acacia koa');
    const rows = within(screen.getByRole('table')).getAllByRole('row');
    expect(rows[1]).toHaveTextContent('Acacia koa');
    expect(rows[1]).toHaveTextContent('100');
    expect(rows[2]).toHaveTextContent('Metrosideros polymorpha');
    expect(rows[3]).toHaveTextContent('300');
    expect(screen.getByText('North')).toBeInTheDocument();
  });

  it('marks manually entered data as not set when a withdrawn species is missing', () => {
    renderWithProviders(
      <PermanentPlotsTab
        plantingSiteId={3}
        plotsWithObservations={[plot]}
        t0Plots={[{ monitoringPlotId: 7, densityData: [densities[0]] }]}
        withdrawnSpeciesPlots={[{ monitoringPlotId: 7, species: [{ speciesId: 2 }] }]}
      />
    );
    expect(screen.getByText(strings.NOT_SET)).toBeInTheDocument();
    expect(screen.queryByText(strings.T0_DATA_IS_SET)).not.toBeInTheDocument();
  });
});

describe('TemporaryPlotsTab', () => {
  it('explains when there are no temporary plots in strata', () => {
    renderWithProviders(<TemporaryPlotsTab strataWithObservations={{}} />);
    expect(screen.getByText(strings.NO_TEMPORARY_PLOTS_WITHIN_STRATA)).toBeInTheDocument();
  });

  it('shows the disabled setting when temporary plots are excluded', () => {
    renderWithProviders(<TemporaryPlotsTab strataWithObservations={{ 5: [plot] }} including={false} />);
    expect(screen.getByRole('checkbox', { name: strings.USE_TEMPORARY_PLOTS_IN_SURVIVAL_RATE })).toBeDisabled();
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('shows the matching stratum data when temporary plots are included', async () => {
    renderWithProviders(
      <TemporaryPlotsTab
        strataWithObservations={{ 5: [plot] }}
        including
        t0SiteData={{
          plantingSiteId: 3,
          plots: [],
          survivalRateIncludesTempPlots: true,
          strata: [{ stratumId: 5, densityData: densities }],
        }}
      />
    );
    expect(screen.getByText(strings.T0_DATA_IS_SET)).toBeInTheDocument();
    expect(await screen.findByText('Acacia koa')).toBeInTheDocument();
    expect(screen.getByText('A')).toBeInTheDocument();
  });
});
