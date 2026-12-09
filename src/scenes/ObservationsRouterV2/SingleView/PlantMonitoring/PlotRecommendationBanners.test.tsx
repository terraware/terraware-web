import React from 'react';

import { rstest } from '@rstest/core';
import { screen, waitFor, within } from '@testing-library/react';

import { ObservationResultsPayload } from 'src/queries/generated/observations';
import { api as projectsApi } from 'src/queries/generated/projects';
import strings from 'src/strings';
import {
  buildOrganization,
  buildPlantingSite,
  buildStratum,
  buildUser,
  captureRequests,
  dialogTitled,
  mockGet,
  renderWithProviders,
} from 'src/test-utils';

import PlantMonitoringView from './index';

rstest.mock('src/scenes/ObservationsRouterV2/Map', () => ({ default: () => null }));

const SITE_URL = '/api/v1/tracking/sites/1';
const snapshot = {
  observationId: 34,
  sampledPlotCount: 3,
  hasSmallSample: true,
  measuredVariability: 12,
  plausibleVariabilityRange: { low: 10, high: 16 },
  configuredPlotCountAtCompletion: 25,
  estimatedPlotCountRange: { low: 4, best: 5, high: 7 },
  recommendation: { type: 'Decrease' as const, recommendedPlotCount: 7 },
};
const strata = [
  buildStratum({ id: 12, name: 'North', latestObservationVariability: snapshot }),
  buildStratum({ id: 13, name: 'South', latestObservationVariability: { ...snapshot, measuredVariability: 14 } }),
  buildStratum({
    id: 14,
    name: 'East',
    latestObservationVariability: { ...snapshot, observationId: 35, measuredVariability: 18 },
  }),
];
const observation: ObservationResultsPayload = {
  isAdHoc: false,
  observationId: 34,
  pending: false,
  plantingSiteId: 1,
  species: [],
  startDate: '2026-02-01',
  state: 'Completed',
  strata: [{ name: 'Old North', stratumId: 12, areaHa: 1, pending: false, species: [], substrata: [] }],
  type: 'Monitoring',
};
const measurement = (value: string) =>
  strings.formatString(strings.MEASURED_VARIABILITY_X_LIKELY_Y_TO_Z_FROM_N_PLOTS, value, '10', '16', '3').toString();

const renderView = (role: 'Owner' | 'Contributor' = 'Owner', suffix = '', projectId?: number) => {
  mockGet(SITE_URL, { site: buildPlantingSite({ strata, projectId }) });
  mockGet(`${SITE_URL}/plotSettings`, {
    strata: [
      {
        stratumId: 12,
        settings: [{ observationType: 'Monitoring', mode: 'Precision Level', plotPrecisionLevel: 'High' }],
      },
    ],
  });
  mockGet('/api/v1/users/me/preferences', { preferences: { plotSelectionParams: true } });
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/species', { species: [] });
  mockGet('/api/v1/tracking/observations/34/results', { observation });
  mockGet('/api/v1/tracking/t0/site/1/allSet', { allSet: true });
  return renderWithProviders(<PlantMonitoringView />, {
    organization: { selectedOrganization: buildOrganization({ role }) },
    path: '/observations/:observationId/*',
    route: `/observations/34${suffix}`,
  });
};

it('shows only site recommendations from the open observation without giving Contributors resolution actions', async () => {
  renderView('Contributor');

  expect(await screen.findByText(measurement('12'))).toBeInTheDocument();
  expect(screen.getByText(measurement('14'))).toBeInTheDocument();
  expect(screen.queryByText(measurement('18'))).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.ACCEPT })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.DISMISS })).not.toBeInTheDocument();
});

it('shows only the selected stratum and confirms the latest decrease using its source observation', async () => {
  const requests = captureRequests('post', `${SITE_URL}/plotSettings/recommendations/accept`);
  const { user } = renderView('Owner', '/stratum/Old%20North');

  const decrease = strings.formatString(
    strings.X_IS_LESS_VARIABLE_THAN_WE_ASSUMED,
    'North',
    '12',
    '10',
    '16',
    '7',
    '25',
    strings.HIGH
  );
  expect(await screen.findByText(decrease.toString())).toBeInTheDocument();
  expect(screen.queryByText(measurement('14'))).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: strings.DISMISS })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: strings.ACCEPT }));
  const review = within(dialogTitled(strings.REVIEW_PRECISION_CHANGES));
  expect(review.getByRole('row', { name: 'North 25 7 16' })).toBeInTheDocument();
  expect(requests).toHaveLength(0);

  await user.click(review.getByRole('button', { name: strings.CONFIRM }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({ stratumId: 12, observationId: 34 });
  await waitFor(() => expect(screen.queryByText(strings.REVIEW_PRECISION_CHANGES)).not.toBeInTheDocument());
});

it('hides recommendation banners for accelerator sites', async () => {
  const projectId = 4;
  mockGet(`/api/v1/projects/${projectId}`, { project: { id: projectId, phase: 'Phase 2 - Plan and Scale' } });
  const { store } = renderView('Owner', '', projectId);

  await waitFor(() =>
    expect(projectsApi.endpoints.getProject.select(projectId)(store.getState()).isSuccess).toBe(true)
  );
  expect(screen.queryByText(measurement('12'))).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.ACCEPT })).not.toBeInTheDocument();
});
