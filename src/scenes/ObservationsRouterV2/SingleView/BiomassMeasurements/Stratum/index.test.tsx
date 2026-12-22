import { screen } from '@testing-library/react';

import { APP_PATHS } from 'src/constants';
import { ObservationResultsPayload } from 'src/queries/generated/observations';
import strings from 'src/strings';
import { buildPlantingSite, buildUser, mockGet, renderWithProviders } from 'src/test-utils';

import BiomassStratumDetails from './index';

const renderStratum = (pending: boolean) => {
  const observation: ObservationResultsPayload = {
    isAdHoc: false,
    observationId: 55,
    pending: false,
    plantingSiteId: 1,
    species: [],
    startDate: '2026-04-01',
    state: 'Completed',
    strata: [
      {
        areaHa: 10,
        completedTime: '2026-04-15T00:00:00Z',
        name: 'Upper Slope',
        pending,
        species: [],
        stratumId: 3,
        substrata: [],
      },
    ],
    type: 'Biomass Measurements',
  };

  mockGet('/api/v1/tracking/observations/55/results', { observation });
  mockGet('/api/v1/tracking/sites/1', { site: buildPlantingSite({ id: 1 }) });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/preferences', { preferences: {} });
  mockGet('/api/v1/species', { species: [] });

  renderWithProviders(<BiomassStratumDetails />, {
    path: APP_PATHS.OBSERVATION_STRATUM_DETAILS_V2,
    route: '/observations/55/stratum/Upper%20Slope',
  });
};

describe('BiomassStratumDetails', () => {
  it('warns when observation calculations are pending', async () => {
    renderStratum(true);

    expect(await screen.findByText(strings.OBSERVATION_CALCULATIONS_ARE_IN_PROGRESS)).toBeInTheDocument();
  });

  it('does not warn after observation calculations are complete', async () => {
    renderStratum(false);

    await screen.findByText('Upper Slope');
    expect(screen.queryByText(strings.OBSERVATION_CALCULATIONS_ARE_IN_PROGRESS)).not.toBeInTheDocument();
  });
});
