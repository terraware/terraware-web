import { describe, expect, it } from '@rstest/core';
import { act, waitFor } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';

import { withSplatObservationContext } from 'src/queries/extensions/splats';
import { api as observationSplatsApi } from 'src/queries/generated/observationSplats';
import { api as observationsApi } from 'src/queries/generated/observations';
import { api as plantingSitesApi } from 'src/queries/generated/plantingSites';
import { api as splatsApi } from 'src/queries/generated/splats';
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
const splatsUrl = '/api/v1/splats';
const { listObservationSplats } = observationSplatsApi.endpoints;
const { getSplatFile, generateSplat, deleteSplat, getSplatInfo, setSplatAnnotations, setSplatNeedsAttention } =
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
        http.get(`${splatsUrl}/${fileId}`, reply('file')),
        http.get(`${splatsUrl}/${observationId}`, reply('collidingFile')),
        http.post(splatsUrl, async ({ request }) => {
          expect(await request.json()).toEqual({ fileId });
          return success();
        }),
        http.delete(`${splatsUrl}/${fileId}`, () => {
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
          store.dispatch(getSplatFile.initiate({ fileId })).unwrap(),
          store.dispatch(getSplatFile.initiate({ fileId: observationId })).unwrap(),
          ...store.dispatch(splatsApi.util.getRunningQueriesThunk()),
        ]);

        if (action === 'generate') {
          await store
            .dispatch(
              generateSplat.initiate(
                withSplatObservationContext({ generateSplatRequestPayload: { fileId } }, observationId)
              )
            )
            .unwrap();
        } else {
          await store.dispatch(deleteSplat.initiate(withSplatObservationContext({ fileId }, observationId))).unwrap();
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

  it('refreshes only the changed splat info after clearing annotations or marking it as needing attention', async () => {
    const otherFileId = 10;
    const fileUrl = `${splatsUrl}/${fileId}`;
    const otherFileUrl = `${splatsUrl}/${otherFileId}`;
    const annotation = { id: 1, fileId, title: 'Plot marker', position: { x: 1, y: 2, z: 3 }, media: [] };
    const fetches = { info: 0, otherInfo: 0 };
    let annotations = [annotation];
    server.use(
      http.get(`${fileUrl}/info`, () => {
        fetches.info++;
        return HttpResponse.json({ status: 'ok', annotations });
      }),
      http.get(`${otherFileUrl}/info`, () => {
        fetches.otherInfo++;
        return HttpResponse.json({ status: 'error' }, { status: 404 });
      }),
      http.post(`${fileUrl}/annotations`, async ({ request }) => {
        expect(await request.json()).toEqual({ annotations: [] });
        annotations = [];
        return HttpResponse.json({ status: 'ok' });
      }),
      http.put(`${fileUrl}/needsAttention`, async ({ request }) => {
        expect(await request.json()).toEqual({ needsAttention: true });
        return HttpResponse.json({ status: 'ok' });
      })
    );
    const store = makeStore();
    await expect(store.dispatch(getSplatInfo.initiate({ fileId })).unwrap()).resolves.toMatchObject({
      annotations: [annotation],
    });
    await expect(store.dispatch(getSplatInfo.initiate({ fileId: otherFileId })).unwrap()).rejects.toMatchObject({
      status: 404,
    });

    await store
      .dispatch(setSplatAnnotations.initiate({ fileId, setSplatAnnotationsRequestPayload: { annotations: [] } }))
      .unwrap();
    await Promise.all(store.dispatch(splatsApi.util.getRunningQueriesThunk()));
    expect(getSplatInfo.select({ fileId })(store.getState()).data?.annotations).toEqual([]);

    await store
      .dispatch(
        setSplatNeedsAttention.initiate({ fileId, setSplatNeedsAttentionRequestPayload: { needsAttention: true } })
      )
      .unwrap();
    await Promise.all(store.dispatch(splatsApi.util.getRunningQueriesThunk()));
    expect(fetches).toEqual({ info: 3, otherInfo: 1 });
  });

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
