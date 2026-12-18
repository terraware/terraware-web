import React from 'react';

import { rstest } from '@rstest/core';
import { act, screen, waitFor, within } from '@testing-library/react';
import { http } from 'msw';

import { MIXPANEL_EVENTS } from 'src/mixpanelEvents';
import { ObservationResultsPayload, api as observationsApi } from 'src/queries/generated/observations';
import { StratumResponsePayload, api as plantingSitesApi } from 'src/queries/generated/plantingSites';
import { api as projectsApi } from 'src/queries/generated/projects';
import { QueryTagTypes } from 'src/queries/tags';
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
  server,
} from 'src/test-utils';
import { ALL_OBSERVATION_TYPES } from 'src/types/Observations';

import ObservationSingleView from '../index';

rstest.mock('src/scenes/ObservationsRouterV2/Map', () => ({ default: () => null }));
const mixpanel = { track: rstest.fn() };
rstest.mock('react-mixpanel-browser', () => ({ useMixpanel: () => mixpanel }));
beforeEach(() => mixpanel.track.mockClear());

const SITE_URL = '/api/v1/tracking/sites/1';
const northRecommendationProperties = {
  planting_site_id: 1,
  stratum_id: 12,
  observation_id: 34,
  direction: 'decrease',
  current_plots: 25,
  recommended_plots: 7,
  plots_measured: 3,
  location: 'observation results',
};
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
  buildStratum({
    id: 15,
    name: 'West',
    latestObservationVariability: {
      ...snapshot,
      recommendation: { ...snapshot.recommendation, resolution: 'Accepted' },
    },
  }),
  buildStratum({
    id: 16,
    name: 'Central',
    latestObservationVariability: {
      ...snapshot,
      recommendation: { ...snapshot.recommendation, resolution: 'Settings Changed' },
    },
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
  strata: [
    {
      name: 'Old North',
      stratumId: 12,
      areaHa: 1,
      completedTime: '2026-02-01T12:00:00Z',
      pending: false,
      species: [],
      substrata: [],
      variability: snapshot,
    },
    {
      name: 'Old East',
      stratumId: 14,
      areaHa: 1,
      completedTime: '2026-02-01T12:00:00Z',
      pending: false,
      species: [],
      substrata: [],
      variability: { ...snapshot, measuredVariability: 11 },
    },
  ],
  type: 'Monitoring',
};
const measurement = (value: string) =>
  strings.formatString(strings.MEASURED_VARIABILITY_X_LIKELY_Y_TO_Z_FROM_N_PLOTS, value, '10', '16', '3').toString();

const mockResolution = (resolution: 'Accepted' | 'Dismissed') => {
  const siteStrata: StratumResponsePayload[] = strata.map((stratum) =>
    stratum.id === 12
      ? {
          ...stratum,
          latestObservationVariability: { ...snapshot, recommendation: { ...snapshot.recommendation, resolution } },
        }
      : stratum
  );
  mockGet(SITE_URL, { site: buildPlantingSite({ strata: siteStrata }) });
};

const mockSettings = (northPlots: number) =>
  mockGet(`${SITE_URL}/plotSettings`, {
    defaultPlotPrecisionLevel: 'High',
    strata: [
      {
        stratumId: 12,
        settings: [
          {
            observationType: 'Monitoring',
            mode: 'Precision Level',
            plotPrecisionLevel: 'High',
            numPermanentPlots: northPlots,
            numTemporaryPlots: 1,
          },
        ],
      },
      {
        stratumId: 13,
        settings: [{ observationType: 'Monitoring', mode: 'Direct', numPermanentPlots: 9, numTemporaryPlots: 0 }],
      },
    ],
  });

const renderView = (
  role: 'Owner' | 'Contributor' | 'Manager' = 'Owner',
  suffix = '',
  projectId?: number,
  results = observation
) => {
  mockGet(SITE_URL, { site: buildPlantingSite({ strata, projectId }) });
  mockSettings(19);
  mockGet('/api/v1/users/me/preferences', { preferences: { plotSelectionParams: true } });
  mockGet('/api/v1/users/me', { user: buildUser() });
  mockGet('/api/v1/users/me/savedTableViews', { views: [] });
  mockGet('/api/v1/species', { species: [] });
  mockGet('/api/v1/tracking/observations/34/results', { observation: results });
  mockGet('/api/v1/tracking/t0/site/1/allSet', { allSet: true });
  return renderWithProviders(<ObservationSingleView />, {
    organization: { selectedOrganization: buildOrganization({ role }) },
    path: '/observations/:observationId/*',
    route: `/observations/34${suffix}`,
  });
};

it('shows one summary of open recommendations from this observation and no resolution actions', async () => {
  const { store } = renderView();

  expect(
    await screen.findByRole('heading', {
      name: strings.formatString(strings.X_PLOT_COUNT_RECOMMENDATIONS, '2').toString(),
    })
  ).toBeInTheDocument();
  expect(screen.getByText(strings.CLICK_A_STRATUM_BELOW_TO_ACCEPT_OR_DISMISS_RECOMMENDATIONS)).toBeInTheDocument();
  expect(screen.queryByText(strings.VARIABILITY_PERCENT)).not.toBeInTheDocument();
  expect(screen.queryByText(measurement('12'))).not.toBeInTheDocument();
  expect(screen.queryByText(measurement('14'))).not.toBeInTheDocument();
  expect(screen.queryByText(measurement('11'))).not.toBeInTheDocument();
  expect(screen.queryByText(measurement('18'))).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.ACCEPT })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.DISMISS })).not.toBeInTheDocument();
  expect(
    mixpanel.track.mock.calls.filter(([event]) => event === MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_VIEWED)
  ).toEqual([
    [MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_VIEWED, expect.objectContaining(northRecommendationProperties)],
    [
      MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_VIEWED,
      expect.objectContaining({ ...northRecommendationProperties, stratum_id: 13 }),
    ],
  ]);

  const refreshed = strata.map((stratum) =>
    stratum.id === 15 ? { ...stratum, latestObservationVariability: snapshot } : stratum
  );
  mockGet(SITE_URL, { site: buildPlantingSite({ strata: refreshed }) });
  await act(async () => {
    await store.dispatch(
      plantingSitesApi.endpoints.getPlantingSite.initiate(
        { id: 1, includeZones: false },
        { subscribe: false, forceRefetch: true }
      )
    );
  });
  expect(
    await screen.findByRole('heading', {
      name: strings.formatString(strings.X_PLOT_COUNT_RECOMMENDATIONS, '3').toString(),
    })
  ).toBeInTheDocument();
  const impressions = mixpanel.track.mock.calls.filter(
    ([event]) => event === MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_VIEWED
  );
  expect(impressions).toHaveLength(3);
  expect(impressions[2][1]).toEqual(expect.objectContaining({ ...northRecommendationProperties, stratum_id: 15 }));
});

it.each(['Contributor', 'Manager'] as const)(
  'shows recommendations without resolution actions for a %s',
  async (role) => {
    renderView(role, '/stratum/Old%20North');

    expect(await screen.findByRole('heading', { name: strings.PLOT_COUNT_RECOMMENDATION })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.ACCEPT })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.DISMISS })).not.toBeInTheDocument();
  }
);

it('shows only the selected stratum and confirms the latest decrease using its source observation', async () => {
  const requests = captureRequests('post', `${SITE_URL}/plotSettings/recommendations/accept`);
  const { user, store } = renderView('Owner', '/stratum/Old%20North');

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
  expect(await screen.findByRole('heading', { name: strings.PLOT_COUNT_RECOMMENDATION })).toBeInTheDocument();
  expect(
    screen.getByText(
      'Based on your last observation, we recommend making a change to the number of monitoring plots per stratum in ' +
        'order to keep the same level of precision. Accepting the recommendation will change the number of monitoring ' +
        'plots for this stratum from 25 to 7 for future observations. Dismissing will keep the current plot settings ' +
        'and hide this recommendation until the next completed observation, but your precision may be lower.'
    )
  ).toBeVisible();
  expect(await screen.findByText(decrease.toString())).not.toBeVisible();
  await user.click(screen.getByText(strings.LEARN_MORE));
  expect(screen.getByText(decrease.toString())).toBeVisible();
  expect(screen.queryByText(measurement('12'))).not.toBeInTheDocument();
  expect(
    screen.getByText(strings.formatString(strings.LIKELY_NEEDS_X_TO_Y_PLOTS_BEST_ESTIMATE_Z, '4', '7', '5').toString())
  ).toBeVisible();
  expect(
    screen.getByText(strings.formatString(strings.WITH_ONLY_X_PLOTS_MEASURED, '3', 'North').toString())
  ).toBeVisible();
  expect(screen.queryByText(measurement('14'))).not.toBeInTheDocument();
  expect(screen.queryByText(measurement('11'))).not.toBeInTheDocument();
  expect(screen.getByText(strings.VARIABILITY_PERCENT)).toBeInTheDocument();
  expect(screen.getByText('12%')).toBeInTheDocument();
  const sampleNote = strings.formatString(strings.WITH_ONLY_X_PLOTS_MEASURED, '3', 'Old North').toString();
  await user.hover(screen.getByLabelText(`${measurement('12')} ${sampleNote}`));
  const variabilityTooltip = await screen.findByRole('tooltip');
  expect(variabilityTooltip).toHaveTextContent(measurement('12'));
  expect(variabilityTooltip).toHaveTextContent(sampleNote);
  expect(screen.getByRole('button', { name: strings.DISMISS })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: strings.ACCEPT }));
  const review = within(dialogTitled(strings.REVIEW_PRECISION_CHANGES));
  expect(review.getByRole('row', { name: 'North 25 7 16' })).toBeInTheDocument();
  expect(requests).toHaveLength(0);

  mockResolution('Accepted');
  mockSettings(7);
  const refreshedSettings = Promise.withResolvers<void>();
  server.use(http.get(`${SITE_URL}/plotSettings`, () => refreshedSettings.promise));
  mockGet('/api/v1/tracking/observations', { observations: [] });
  await user.click(review.getByRole('button', { name: strings.CONFIRM }));
  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({ stratumId: 12, observationId: 34 });
  await waitFor(() => expect(screen.queryByText(strings.REVIEW_PRECISION_CHANGES)).not.toBeInTheDocument());
  refreshedSettings.resolve();
  await waitFor(() =>
    expect(mixpanel.track.mock.calls.filter(([event]) => event === MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED)).toEqual([
      [
        MIXPANEL_EVENTS.PLOT_SETTINGS_UPDATED,
        expect.objectContaining({
          planting_site_id: 1,
          source: 'recommendation',
          scope: 'strata',
          default_precision_level: 'High',
          previous_default_precision_level: 'High',
          strata_changed: 1,
          custom_strata: 0,
          direct_strata: 1,
          plots_before: 29,
          plots_after: 17,
          levels_previewed: [],
          observation_in_progress: false,
          direction: 'decrease',
          observation_id: 34,
          stratum_ids: [12],
          stratum_previous_modes: ['Preset'],
          stratum_modes: ['Preset'],
          stratum_previous_precision_levels: ['High'],
          stratum_precision_levels: ['High'],
          stratum_plots_before: [20],
          stratum_plots_after: [8],
        }),
      ],
    ])
  );
  await waitFor(() =>
    expect(screen.queryByRole('heading', { name: strings.PLOT_COUNT_RECOMMENDATION })).not.toBeInTheDocument()
  );
  expect(screen.queryByText(decrease.toString())).not.toBeInTheDocument();
  expect(screen.getByText('12%')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.ACCEPT })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.DISMISS })).not.toBeInTheDocument();
  const selectObservations = observationsApi.endpoints.listObservations.select({
    plantingSiteId: 1,
    observationType: ALL_OBSERVATION_TYPES,
  });
  store.dispatch(observationsApi.util.invalidateTags([{ type: QueryTagTypes.Observation, id: 'LIST' }]));
  await waitFor(() => expect(selectObservations(store.getState()).isUninitialized).toBe(true));
});

it('dismisses the selected recommendation with the X and removes its entire banner', async () => {
  const requests = captureRequests('post', `${SITE_URL}/plotSettings/recommendations/dismiss`);
  const { user } = renderView('Owner', '/stratum/Old%20North');

  const dismiss = await screen.findByRole('button', { name: strings.DISMISS });
  await user.hover(dismiss);
  expect(await screen.findByRole('tooltip', { name: strings.DISMISS })).toBeInTheDocument();
  mockResolution('Dismissed');
  await user.click(dismiss);

  await waitFor(() => expect(requests).toHaveLength(1));
  expect(await requests[0].json()).toEqual({ stratumId: 12, observationId: 34 });
  await waitFor(() =>
    expect(screen.queryByRole('heading', { name: strings.PLOT_COUNT_RECOMMENDATION })).not.toBeInTheDocument()
  );
  expect(screen.queryByText(measurement('12'))).not.toBeInTheDocument();
  expect(mixpanel.track).toHaveBeenCalledWith(
    MIXPANEL_EVENTS.PLOT_COUNT_RECOMMENDATION_DISMISSED,
    expect.objectContaining(northRecommendationProperties)
  );
});

it.each([undefined, 'Accepted', 'Dismissed'] as const)(
  'shows only the superseded stratum variability stat with recommendation resolution %s',
  async (resolution) => {
    const results = {
      ...observation,
      strata: observation.strata.map((stratum) =>
        stratum.stratumId === 14 && stratum.variability
          ? {
              ...stratum,
              variability: { ...stratum.variability, recommendation: { ...snapshot.recommendation, resolution } },
            }
          : stratum
      ),
    };
    const { user } = renderView('Owner', '/stratum/Old%20East', undefined, results);

    expect(await screen.findByText(strings.VARIABILITY_PERCENT)).toBeInTheDocument();
    expect(screen.getByText('11%')).toBeInTheDocument();
    const note = strings.formatString(strings.WITH_ONLY_X_PLOTS_MEASURED, '3', 'Old East').toString();
    expect(screen.queryByText(measurement('11'))).not.toBeInTheDocument();
    await user.hover(screen.getByLabelText(`${measurement('11')} ${note}`));
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent(measurement('11'));
    expect(tooltip).toHaveTextContent(note);
    expect(screen.queryByText('Accepted')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Plot Count Recommendation' })).not.toBeInTheDocument();
    expect(screen.queryByText(measurement('18'))).not.toBeInTheDocument();
    expect(screen.queryByText(/more variable|less variable/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.ACCEPT })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: strings.DISMISS })).not.toBeInTheDocument();
  }
);

it('shows the observation variability stat and no recommendation banner for a deleted stratum', async () => {
  const results = {
    ...observation,
    strata: [
      ...observation.strata,
      {
        name: 'Deleted Stratum',
        areaHa: 1,
        completedTime: '2026-02-01T12:00:00Z',
        pending: false,
        species: [],
        substrata: [],
        variability: { ...snapshot, measuredVariability: 15 },
      },
    ],
  };
  renderView('Owner', '/stratum/Deleted%20Stratum', undefined, results);

  expect(await screen.findByText(strings.VARIABILITY_PERCENT)).toBeInTheDocument();
  expect(screen.getByText('15%')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: strings.PLOT_COUNT_RECOMMENDATION })).not.toBeInTheDocument();
});

it('hides recommendation banners for accelerator sites', async () => {
  const projectId = 4;
  mockGet(`/api/v1/projects/${projectId}`, { project: { id: projectId, phase: 'Phase 2 - Plan and Scale' } });
  const { store } = renderView('Owner', '', projectId);

  await waitFor(() =>
    expect(projectsApi.endpoints.getProject.select(projectId)(store.getState()).isSuccess).toBe(true)
  );
  expect(
    screen.queryByText(strings.CLICK_A_STRATUM_BELOW_TO_ACCEPT_OR_DISMISS_RECOMMENDATIONS)
  ).not.toBeInTheDocument();
  expect(screen.queryByText(measurement('11'))).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: strings.ACCEPT })).not.toBeInTheDocument();
});
