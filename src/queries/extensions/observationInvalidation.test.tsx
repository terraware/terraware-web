import { describe, expect, it } from '@rstest/core';
import { act, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { api as splatsApi } from 'src/queries/generated/observationSplats';
import { api as observationsApi } from 'src/queries/generated/observations';
import { api as plantingSitesApi } from 'src/queries/generated/plantingSites';
import { api as statsApi } from 'src/queries/generated/stats';
import { useSearchVirtualWalkthroughsQuery } from 'src/queries/search/virtualWalkthroughs';
import { makeStore } from 'src/redux/store';
import { renderWithProviders, server } from 'src/test-utils';

const observationId = 42;
const otherObservationId = 43;
const fileId = 9;
const observationsUrl = '/api/v1/tracking/observations';
const observationUrl = `${observationsUrl}/${observationId}`;
const otherObservationUrl = `${observationsUrl}/${otherObservationId}`;
const { listObservationSplats, getObservationSplatFile, generateObservationSplatFile, deleteObservationSplat } =
  splatsApi.endpoints;
const { getObservationBirdnetResults, getObservationResults, listObservationResults, getObservationStats } =
  observationsApi.endpoints;

const VirtualWalkthroughSearch = () => {
  useSearchVirtualWalkthroughsQuery(1);
  return null;
};

describe('observation cache invalidation', () => {
  it.each(['generate', 'delete'] as const)(
    'refreshes both splat lists and scoped BirdNET results on %s without refetching file details',
    async (action) => {
      const fetches = { search: 0, splats: 0, otherSplats: 0, birds: 0, otherBirds: 0, file: 0, collidingFile: 0 };
      let birdnetUnavailable = action === 'delete';
      const reply =
        (key: keyof typeof fetches, payload: object = {}) =>
        () => {
          fetches[key]++;
          return HttpResponse.json({ status: 'ok', ...payload });
        };
      const success = () => HttpResponse.json({ status: 'ok' });
      server.use(
        http.post('/api/v1/search', reply('search', { results: [] })),
        http.get(`${observationUrl}/splats`, reply('splats', { splats: [] })),
        http.get(`${otherObservationUrl}/splats`, reply('otherSplats', { splats: [] })),
        http.get(`${observationUrl}/birdnet`, () => {
          if (birdnetUnavailable) {
            fetches.birds++;
            return HttpResponse.json({ status: 'error' }, { status: 503 });
          }
          return reply('birds', { results: [] })();
        }),
        http.get(`${otherObservationUrl}/birdnet`, reply('otherBirds', { results: [] })),
        http.get(`${observationUrl}/splats/${fileId}`, reply('file')),
        http.get(`${otherObservationUrl}/splats/${observationId}`, reply('collidingFile')),
        http.post(`${observationUrl}/splats`, success),
        http.delete(`${observationUrl}/splats/${fileId}`, () => {
          birdnetUnavailable = false;
          return success();
        })
      );
      const { store } = renderWithProviders(<VirtualWalkthroughSearch />);
      await waitFor(() => expect(fetches.search).toBe(1));
      await act(async () => {
        await Promise.all([
          store.dispatch(listObservationSplats.initiate({ observationId, monitoringPlotId: 1 })).unwrap(),
          store.dispatch(listObservationSplats.initiate({ observationId: otherObservationId })).unwrap(),
          store.dispatch(getObservationBirdnetResults.initiate({ observationId, fileId })),
          store.dispatch(getObservationBirdnetResults.initiate({ observationId: otherObservationId })).unwrap(),
          store.dispatch(getObservationSplatFile.initiate({ observationId, fileId })).unwrap(),
          store
            .dispatch(getObservationSplatFile.initiate({ observationId: otherObservationId, fileId: observationId }))
            .unwrap(),
          ...store.dispatch(splatsApi.util.getRunningQueriesThunk()),
        ]);

        if (action === 'generate') {
          await store
            .dispatch(generateObservationSplatFile.initiate({ observationId, generateSplatRequestPayload: { fileId } }))
            .unwrap();
        } else {
          await store.dispatch(deleteObservationSplat.initiate({ observationId, fileId })).unwrap();
        }
        await Promise.all(store.dispatch(splatsApi.util.getRunningQueriesThunk()));
      });

      expect(fetches).toEqual({
        search: 2,
        splats: 2,
        otherSplats: 1,
        birds: 2,
        otherBirds: 1,
        file: 1,
        collidingFile: 1,
      });
      expect(getObservationBirdnetResults.select({ observationId, fileId })(store.getState()).data?.results).toEqual(
        []
      );
    }
  );

  it('refreshes the recalculated site status, results, and stats without refetching unrelated sites', async () => {
    const plantingSiteId = 7;
    const otherSiteId = 8;
    const siteUrl = `/api/v1/tracking/sites/${plantingSiteId}`;
    const otherSiteUrl = `/api/v1/tracking/sites/${otherSiteId}`;
    const observation = { observationId, plantingSiteId };
    const fetches = { status: 0, otherStatus: 0, result: 0, results: 0, siteStats: 0, otherStats: 0, trackingStats: 0 };
    let calculationInProgress = true;
    const reply = (key: keyof typeof fetches, payload: () => object) => () => {
      fetches[key]++;
      return HttpResponse.json({ status: 'ok', ...payload() });
    };
    server.use(
      http.get(
        `${siteUrl}/calculationInProgress`,
        reply('status', () => ({ calculationInProgress }))
      ),
      http.get(
        `${otherSiteUrl}/calculationInProgress`,
        reply('otherStatus', () => ({ calculationInProgress: true }))
      ),
      http.get(
        `${observationUrl}/results`,
        reply('result', () => ({ observation }))
      ),
      http.get(
        `${observationsUrl}/results`,
        reply('results', () => ({ observations: [observation] }))
      ),
      http.get(`${observationsUrl}/results/stats`, ({ request }) => {
        const id = Number(new URL(request.url).searchParams.get('plantingSiteId'));
        return reply(id === plantingSiteId ? 'siteStats' : 'otherStats', () => ({ stats: [] }))();
      }),
      http.get(
        '/api/v1/tracking/stats',
        reply('trackingStats', () => ({}))
      ),
      http.post(`${siteUrl}/completeSurvivalRateCalculation`, () => {
        calculationInProgress = false;
        return HttpResponse.json({ status: 'ok', calculationInProgress });
      })
    );
    const store = makeStore();
    const { getSurvivalRateCalculationInProgress, completeSurvivalRateCalculation } = plantingSitesApi.endpoints;
    await Promise.all([
      store.dispatch(getSurvivalRateCalculationInProgress.initiate(plantingSiteId)).unwrap(),
      store.dispatch(getSurvivalRateCalculationInProgress.initiate(otherSiteId)).unwrap(),
      store.dispatch(getObservationResults.initiate({ observationId })).unwrap(),
      store.dispatch(listObservationResults.initiate({ plantingSiteId })).unwrap(),
      store.dispatch(getObservationStats.initiate({ plantingSiteId })).unwrap(),
      store.dispatch(getObservationStats.initiate({ plantingSiteId: otherSiteId })).unwrap(),
      store.dispatch(statsApi.endpoints.getAggregatedTrackingStats.initiate({ projectId: 1 })).unwrap(),
    ]);

    await store.dispatch(completeSurvivalRateCalculation.initiate({ id: plantingSiteId })).unwrap();
    await Promise.all(store.dispatch(plantingSitesApi.util.getRunningQueriesThunk()));

    expect(fetches).toEqual({
      status: 2,
      otherStatus: 1,
      result: 2,
      results: 2,
      siteStats: 2,
      otherStats: 1,
      trackingStats: 2,
    });
    expect(
      getSurvivalRateCalculationInProgress.select(plantingSiteId)(store.getState()).data?.calculationInProgress
    ).toBe(false);
  });
});
