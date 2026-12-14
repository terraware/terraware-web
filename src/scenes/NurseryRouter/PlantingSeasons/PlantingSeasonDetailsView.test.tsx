import React from 'react';

import { screen } from '@testing-library/react';

import strings from 'src/strings';
import { buildPlantingSite, mockGet, mockPost, renderWithProviders } from 'src/test-utils';

import PlantingSeasonDetailsView from './PlantingSeasonDetailsView';

it('links the planting plans and site in the season breadcrumbs', async () => {
  mockGet('/api/v1/planting-seasons/17', {
    season: {
      id: 17,
      name: 'Winter 2026',
      plantingSiteId: 42,
      startDate: '2026-06-01',
      endDate: '2026-09-30',
      status: 'Active',
      speciesTargets: [],
    },
  });
  mockGet('/api/v1/tracking/sites/42', { site: buildPlantingSite({ id: 42, name: 'North site' }) });
  mockGet('/api/v1/planting-seasons/17/species-targets', { targets: [] });
  mockGet('/api/v1/planting-seasons/17/scheduled-dates', { scheduledDates: [] });
  mockGet('/api/v1/species', { species: [] });
  mockGet('/api/v1/planting-seasons/notifications', { notifications: [] });
  mockPost('/api/v1/search', { results: [] });
  mockPost('/api/v1/events/list', { events: [] });

  renderWithProviders(<PlantingSeasonDetailsView />, {
    route: '/planting-seasons/17',
    path: '/planting-seasons/:plantingSeasonId',
  });

  const siteLink = await screen.findByRole('link', { name: 'North site' });
  expect(siteLink).toHaveAttribute('href', '/planting-plans/42?section=plantingSeasons');
  expect(screen.getByRole('link', { name: strings.PLANTING_PLANS })).toHaveAttribute('href', '/planting-plans');
  expect(screen.getByRole('link', { name: 'Winter 2026' })).toBeInTheDocument();
});
